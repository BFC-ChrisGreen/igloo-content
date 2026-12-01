package main

// Opening the games launcher in Igloo Core Engine (ICE) when no game is running, so the Surface
// can start a session from nothing. It uses the ICE API: a local TCP connection that takes
// URI messages such as "apikey?value=x" and "session/load?...". The settings live in
// igloo-remote-ice.txt next to this program, so they can be changed on the Igloo PC.
import (
	"bufio"
	"fmt"
	"net"
	"os"
	"path/filepath"
	"strings"
	"time"
)

const iceDefaults = `# Igloo Remote: opening the games launcher in Igloo Core Engine (ICE)
# Used by the "Open the games launcher" button on the Surface when no game is running.
# Lines starting with # are notes. Changes take effect the next time the button is pressed.

# The ICE API key: the LAST TWO PARTS of the licence key shown in ICE under Config > Activate.
# For XXXXXX-XXXXXX-XXXXXX-XXXXXX-09345D-0B7677 type 09345D-0B7677
apikey=

# The saved ICE session that holds the launcher WebView (its name or its id, see "load" below).
session=Igloo games

# Where ICE listens for API messages (TCP). ICE uses port 10000 for TCP by default.
address=127.0.0.1:10000

# The message that opens the session. {session} is replaced by the setting above.
# If ICE doesn't load it, the black window shows ICE's replies, including its list of sessions,
# so you can see whether it wants the session's name or its id and change this line, e.g.
#   load=session/load?id={session}
load=session/load?name={session}

# How each message ends: newline, crlf, null or none.
terminator=newline
`

type iceConfig struct{ apikey, session, address, load, term string }

func loadICE() iceConfig {
	exe, _ := os.Executable()
	p := filepath.Join(filepath.Dir(exe), "igloo-remote-ice.txt")
	b, err := os.ReadFile(p)
	if err != nil {
		os.WriteFile(p, []byte(strings.ReplaceAll(iceDefaults, "\n", "\r\n")), 0644)
		b = []byte(iceDefaults)
	}
	c := iceConfig{session: "Igloo games", address: "127.0.0.1:10000", load: "session/load?name={session}", term: "newline"}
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
		case "terminator":
			c.term = strings.ToLower(v)
		}
	}
	return c
}

// openLauncher sends the API key and the load message to ICE, logging everything ICE says back.
func openLauncher() (bool, string) {
	c := loadICE()
	if c.apikey == "" {
		logf("Open the games launcher: no ICE API key yet. Put it in igloo-remote-ice.txt.")
		return false, "The ICE API key isn't set up yet. Ask the person who looks after the Igloo PC (igloo-remote-ice.txt)."
	}
	conn, err := net.DialTimeout("tcp", c.address, 3*time.Second)
	if err != nil {
		logf("Open the games launcher: can't reach ICE at", c.address, "-", err)
		return false, "Couldn't reach Igloo Core Engine. Is it running?"
	}
	defer conn.Close()
	end := map[string]string{"crlf": "\r\n", "null": "\x00", "none": ""}[c.term]
	if c.term == "" || c.term == "newline" {
		end = "\n"
	}
	// log ICE's replies (they show the session list, errors and so on)
	go func() {
		r := bufio.NewReader(conn)
		buf := make([]byte, 4096)
		for {
			conn.SetReadDeadline(time.Now().Add(4 * time.Second))
			n, err := r.Read(buf)
			if n > 0 {
				for _, l := range strings.FieldsFunc(string(buf[:n]), func(r rune) bool { return r == '\n' || r == '\r' || r == 0 }) {
					logf("  ICE:", l)
				}
			}
			if err != nil {
				return
			}
		}
	}()
	send := func(m string) error {
		conn.SetWriteDeadline(time.Now().Add(2 * time.Second))
		_, err := conn.Write([]byte(m + end))
		return err
	}
	load := strings.ReplaceAll(c.load, "{session}", c.session)
	if err := send("apikey?value=" + c.apikey); err != nil {
		return false, "Igloo Core Engine closed the connection."
	}
	time.Sleep(300 * time.Millisecond)
	send("sessionList/get")
	time.Sleep(500 * time.Millisecond)
	logf("Open the games launcher: sending", load)
	if err := send(load); err != nil {
		return false, "Igloo Core Engine closed the connection."
	}
	time.Sleep(1500 * time.Millisecond)
	return true, fmt.Sprintf("Asked the Igloo to open \"%s\". The games should appear in a few seconds.", c.session)
}
