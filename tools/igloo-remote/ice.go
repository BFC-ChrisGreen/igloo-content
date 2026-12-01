package main

// Opening the games launcher in Igloo Core Engine (ICE) when no game is running, so the Surface
// can start a session from nothing. It uses the ICE API: URI messages such as "apikey?value=x"
// and "session/load?name=..." sent to ICE on this PC. ICE's documentation doesn't say how each
// message must end, so by default this tries TCP with a newline, a null byte and CRLF, then UDP,
// and uses the first way ICE answers "app/ping". The settings live in igloo-remote-ice.txt next
// to this program and are read again on every button press.
import (
	"fmt"
	"net"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"time"
)

const iceDefaults = `# Igloo Remote: opening the games launcher in Igloo Core Engine (ICE)
# Only needed if your ICE licence includes the API. Without it, keep the launcher open (load the
# Launcher session when ICE starts, e.g. with &standby=1 in its address): the Surface's power
# button then wakes it from standby, and Standby on the wall or Surface powers it down.
# Lines starting with # are notes. Changes take effect the next time the button is pressed.

# on = use the ICE API (needs a licence with the API). off = don't.
api=off

# The ICE API key: the LAST TWO PARTS of the licence key shown in ICE under Config > Activate.
# For XXXXXX-XXXXXX-XXXXXX-XXXXXX-09345D-0B7677 type 09345D-0B7677
apikey=

# The name of the saved ICE session that holds the launcher WebView.
session=Launcher

# Where ICE listens for API messages: TCP on this port, UDP on the next one (10000 and 10001).
address=127.0.0.1:10000

# The message that opens the session. {session} is replaced by the setting above.
# To use the session's id (UUID, shown in ICE's Edit Session window) instead of its name:
#   load=session/load?id=<the id>
load=session/load?name={session}

# The message that closes the launcher and goes back to the Igloo home screen
# (the Close button on the wall, or Close the launcher on the Surface).
close=session/clear

# How each message ends: auto (try them all), newline, crlf, null, or udp.
terminator=auto
`

type iceConfig struct {
	apikey, session, address, load, close, term string
	api                                         bool
}

func loadICE() iceConfig {
	exe, _ := os.Executable()
	p := filepath.Join(filepath.Dir(exe), "igloo-remote-ice.txt")
	b, err := os.ReadFile(p)
	if err != nil {
		os.WriteFile(p, []byte(strings.ReplaceAll(iceDefaults, "\n", "\r\n")), 0644)
		b = []byte(iceDefaults)
	}
	c := iceConfig{session: "Launcher", address: "127.0.0.1:10000", load: "session/load?name={session}", close: "session/clear", term: "auto"}
	for _, line := range strings.Split(string(b), "\n") {
		line = strings.TrimSpace(line)
		if line == "" || strings.HasPrefix(line, "#") {
			continue
		}
		k, v, ok := strings.Cut(line, "=")
		if !ok {
			continue
		}
		k, v = strings.ToLower(strings.TrimSpace(k)), strings.TrimSpace(v)
		switch k {
		case "apikey":
			c.apikey = v
		case "session":
			c.session = v
		case "address":
			if v != "" {
				c.address = v
			}
		case "load":
			if v != "" {
				c.load = v
			}
		case "close":
			if v != "" {
				c.close = v
			}
		case "terminator":
			c.term = strings.ToLower(v)
		case "api":
			c.api = strings.EqualFold(v, "on") || v == "1" || strings.EqualFold(v, "yes")
		}
	}
	// the first version of this file said terminator=newline before ICE was tested: treat it as auto
	if c.term == "" || c.term == "newline" {
		c.term = "auto"
	}
	return c
}

// one way of talking to ICE
type iceLink struct {
	name string
	conn net.Conn
	end  string
	mu   sync.Mutex
	got  []string
}

func (l *iceLink) send(m string) error {
	l.conn.SetWriteDeadline(time.Now().Add(2 * time.Second))
	_, err := l.conn.Write([]byte(m + l.end))
	return err
}

// read collects everything ICE says, split into messages, until the connection closes
func (l *iceLink) read() {
	buf := make([]byte, 8192)
	for {
		l.conn.SetReadDeadline(time.Now().Add(6 * time.Second))
		n, err := l.conn.Read(buf)
		if n > 0 {
			for _, s := range strings.FieldsFunc(string(buf[:n]), func(r rune) bool { return r == '\n' || r == '\r' || r == 0 }) {
				l.mu.Lock()
				l.got = append(l.got, s)
				l.mu.Unlock()
				logf("  ICE replied (" + l.name + "): " + s)
			}
		}
		if err != nil {
			return
		}
	}
}

func (l *iceLink) heard(sub string) bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	for _, s := range l.got {
		if sub == "" || strings.Contains(s, sub) {
			return true
		}
	}
	return false
}

func dialICE(c iceConfig, kind string) (*iceLink, error) {
	if kind == "udp" {
		host, port, err := net.SplitHostPort(c.address)
		if err != nil {
			return nil, err
		}
		p, _ := strconv.Atoi(port)
		conn, err := net.Dial("udp", net.JoinHostPort(host, strconv.Itoa(p+1)))
		if err != nil {
			return nil, err
		}
		return &iceLink{name: "UDP " + strconv.Itoa(p+1), conn: conn}, nil
	}
	conn, err := net.DialTimeout("tcp", c.address, 3*time.Second)
	if err != nil {
		return nil, err
	}
	end := map[string]string{"newline": "\n", "crlf": "\r\n", "null": "\x00"}[kind]
	return &iceLink{name: "TCP, " + kind, conn: conn, end: end}, nil
}

// openLauncher asks ICE to load the launcher session; closeLauncher clears it (back to the home screen).
func openLauncher() (bool, string) {
	c := loadICE()
	ok, why := iceRun(c, "Power button", strings.ReplaceAll(c.load, "{session}", c.session))
	if ok {
		return true, fmt.Sprintf("Opening \"%s\" on the Igloo…", c.session)
	}
	return false, why
}

func closeLauncher() (bool, string) {
	c := loadICE()
	ok, why := iceRun(c, "Close the launcher", c.close)
	if ok {
		return true, "Closing the launcher…"
	}
	return false, why
}

// iceRun logs in to ICE, checks it answers app/ping, then sends one message.
func iceRun(c iceConfig, what, msg string) (bool, string) {
	if c.apikey == "" {
		logf(what + ": no ICE API key yet. Put it in igloo-remote-ice.txt.")
		return false, "The ICE API key isn't set up yet (igloo-remote-ice.txt on the Igloo PC)."
	}
	kinds := []string{"newline", "null", "crlf", "udp"}
	if c.term != "auto" {
		kinds = []string{c.term}
	}
	var tcpErr error
	for _, kind := range kinds {
		l, err := dialICE(c, kind)
		if err != nil {
			tcpErr = err
			logf(what+": can't reach ICE ("+kind+"):", err)
			continue
		}
		go l.read()
		l.send("apikey?value=" + c.apikey)
		time.Sleep(250 * time.Millisecond)
		l.send("app/ping")
		deadline := time.Now().Add(1500 * time.Millisecond)
		for time.Now().Before(deadline) && !l.heard("") {
			time.Sleep(50 * time.Millisecond)
		}
		if !l.heard("") {
			logf(what + ": ICE didn't answer over " + l.name + ", trying the next way")
			l.conn.Close()
			continue
		}
		logf(what + ": ICE answered over " + l.name + ". Sending " + msg)
		if kind != "udp" && c.term == "auto" {
			logf("  (to skip the tries next time, put terminator=" + kind + " in igloo-remote-ice.txt)")
		}
		l.send(msg)
		time.Sleep(2000 * time.Millisecond)
		l.conn.Close()
		return true, ""
	}
	if tcpErr != nil {
		return false, "Couldn't reach Igloo Core Engine. Is it running?"
	}
	logf(what + ": ICE never answered. Check the API key in igloo-remote-ice.txt (the last two parts of the licence key) and that ICE is running.")
	return false, "Igloo Core Engine didn't answer. Check the API key on the Igloo PC."
}
