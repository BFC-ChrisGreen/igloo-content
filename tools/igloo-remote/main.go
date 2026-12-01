package main

// Igloo Remote: links the Igloo games (running on this PC) to the facilitator
// screen on a Surface or any tablet on the same network.
import (
	"embed"
	"io/fs"
	"crypto/rand"
	"encoding/json"
	"flag"
	"fmt"
	"math/big"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

//go:embed skin
var skinFS embed.FS

//go:embed remote.html
var dmPage []byte

// the app icon and name for the Surface (browser tab, "Pin to Start", app shortcuts)
//
//go:embed app
var appFS embed.FS

const manifest = `{"name":"Igloo Remote","short_name":"Igloo Remote","description":"Trackpad, movement pad and facilitator screen for the Igloo games","start_url":"/","scope":"/","display":"standalone","background_color":"#0d1320","theme_color":"#0d1320","icons":[{"src":"/app/icon-192.png","sizes":"192x192","type":"image/png"},{"src":"/app/icon-512.png","sizes":"512x512","type":"image/png"},{"src":"/app/icon-maskable-512.png","sizes":"512x512","type":"image/png","purpose":"maskable"}]}`

//go:embed script.json
var scriptJSON []byte

var (
	mu        sync.Mutex
	games     = map[*Conn]bool{} // every game page connected (normally one)
	lastState string             // the most recent state message
	lastAbout string             // the running game's "about" message (its name and what it offers)
	facs      = map[*Conn]bool{} // value: true once the facilitator passcode has been entered
	pin       string
	facCode   string
)

var logCh = make(chan string, 512)

// logf never blocks the connections, even if the console window is paused.
func logf(a ...any) {
	line := time.Now().Format("15:04:05") + " " + fmt.Sprintln(a...)
	select {
	case logCh <- line:
	default:
	}
}

func loadPin() string {
	exe, _ := os.Executable()
	p := filepath.Join(filepath.Dir(exe), "igloo-remote-pin.txt")
	if b, err := os.ReadFile(p); err == nil {
		if s := strings.TrimSpace(string(b)); len(s) >= 4 {
			return s
		}
	}
	n, _ := rand.Int(rand.Reader, big.NewInt(9000))
	s := fmt.Sprintf("%04d", n.Int64()+1000)
	os.WriteFile(p, []byte(s+"\r\n"), 0644)
	return s
}

func loadCode() string {
	exe, _ := os.Executable()
	p := filepath.Join(filepath.Dir(exe), "igloo-remote-facilitator-code.txt")
	if b, err := os.ReadFile(p); err == nil {
		if s := strings.TrimSpace(string(b)); len(s) >= 4 {
			return s
		}
	}
	os.WriteFile(p, []byte("1471\r\n"), 0644)
	return "1471"
}

// Commands a Surface may send before the facilitator passcode: the trackpad, the movement pad
// for games that can walk, and standby (only the launcher acts on it).
var openCmds = map[string]bool{"pointer": true, "pointerto": true, "tap": true, "about": true, "move": true, "turn": true, "standby": true}

func isLocal(r *http.Request) bool {
	host, _, _ := net.SplitHostPort(r.RemoteAddr)
	ip := net.ParseIP(host)
	return ip != nil && ip.IsLoopback()
}

// toFacs sends to every Surface, or (public=false) only to those unlocked with the facilitator passcode.
func toFacs(msg string, public bool) {
	mu.Lock()
	list := make([]*Conn, 0, len(facs))
	for f, ok := range facs {
		if public || ok {
			list = append(list, f)
		}
	}
	mu.Unlock()
	for _, f := range list {
		f.Send(msg)
	}
}

func handleWS(w http.ResponseWriter, r *http.Request) {
	role := r.URL.Query().Get("role")
	if role == "game" && !isLocal(r) {
		http.Error(w, "games must run on this PC", http.StatusForbidden)
		return
	}
	c, err := upgrade(w, r)
	if err != nil {
		return
	}
	defer c.Close()
	if role == "game" {
		mu.Lock()
		games[c] = true
		n := len(games)
		mu.Unlock()
		logf("game connected", fmt.Sprintf("(%d open)", n))
		pictures, named := 0, ""
		for {
			m, err := c.Read()
			if err != nil {
				break
			}
			var head struct{ Type, Title string }
			json.Unmarshal([]byte(m), &head)
			if head.Type == "about" && head.Title != "" && head.Title != named {
				named = head.Title
				logf(named+" is linked to the Surface")
			}
			if head.Type == "state" || head.Type == "about" {
				mu.Lock()
				if head.Type == "state" {
					lastState = m
				} else {
					lastAbout = m
				}
				mu.Unlock()
			}
			if head.Type == "closeice" && loadICE().api { // (ICE API only) clear the session: back to the Igloo home screen
				logf("The launcher asked to close")
				go func() {
					ok, text := closeLauncher()
					b, _ := json.Marshal(map[string]any{"type": "iceclose", "ok": ok, "text": text})
					c.Send(string(b))
				}()
				continue
			}
			if head.Type == "dmframe" {
				pictures++
				if pictures == 1 {
					logf("DM panel is being sent to the Surface", fmt.Sprintf("(%d KB a picture)", len(m)/1024))
				}
			}
			toFacs(m, head.Type == "about")
		}
		mu.Lock()
		delete(games, c)
		left := len(games)
		mu.Unlock()
		if left == 0 {
			mu.Lock()
			lastState, lastAbout = "", ""
			mu.Unlock()
			toFacs(`{"type":"gone"}`, true)
		}
		logf("game closed", fmt.Sprintf("(%d open)", left))
		return
	}
	// facilitator screen
	if r.URL.Query().Get("pin") != pin {
		logf("Surface tried a wrong PIN")
		c.Send(`{"type":"badpin"}`)
		time.Sleep(300 * time.Millisecond)
		return
	}
	mu.Lock()
	facs[c] = false
	ab := lastAbout
	mu.Unlock()
	c.Send(`{"type":"hello"}`)
	if ab != "" {
		c.Send(ab)
	}
	logf("Surface connected (PIN accepted, trackpad only)")
	for {
		m, err := c.Read()
		if err != nil {
			break
		}
		var cm struct{ Cmd, Code string }
		json.Unmarshal([]byte(m), &cm)
		mu.Lock()
		elevated := facs[c]
		mu.Unlock()
		if cm.Cmd == "unlock" {
			if cm.Code == facCode {
				mu.Lock()
				facs[c] = true
				st, ab := lastState, lastAbout
				mu.Unlock()
				c.Send(`{"type":"unlocked"}`)
				if ab != "" {
					c.Send(ab)
				}
				if st != "" {
					c.Send(st)
				}
				logf("Surface unlocked the facilitator screen")
			} else {
				logf("Surface tried a wrong facilitator passcode")
				time.Sleep(800 * time.Millisecond)
				c.Send(`{"type":"badcode"}`)
			}
			continue
		}
		if cm.Cmd == "openlauncher" {
			mu.Lock()
			list := make([]*Conn, 0, len(games))
			for g := range games {
				list = append(list, g)
			}
			mu.Unlock()
			if len(list) > 0 { // the launcher is open (on standby): wake it
				logf("Surface pressed the power button: waking the launcher")
				for _, g := range list {
					g.Send(`{"type":"cmd","cmd":"wake"}`)
				}
				c.Send(`{"type":"ice","ok":true,"text":"Starting the games…"}`)
				continue
			}
			if !loadICE().api {
				logf("Surface pressed the power button, but the launcher isn't open on the Igloo")
				c.Send(`{"type":"ice","ok":false,"text":"The games launcher isn't open on the Igloo. Load the Launcher session in Igloo Control Panel."}`)
				continue
			}
			logf("Surface asked to open the games launcher")
			go func() {
				ok, text := openLauncher()
				b, _ := json.Marshal(map[string]any{"type": "ice", "ok": ok, "text": text})
				c.Send(string(b))
			}()
			continue
		}
		if cm.Cmd == "lockfac" {
			mu.Lock()
			facs[c] = false
			mu.Unlock()
			c.Send(`{"type":"locked"}`)
			continue
		}
		if !elevated && !openCmds[cm.Cmd] {
			continue
		}
		mu.Lock()
		list := make([]*Conn, 0, len(games))
		for g := range games {
			list = append(list, g)
		}
		mu.Unlock()
		if len(list) == 0 {
			c.Send(`{"type":"gone"}`)
		}
		for _, g := range list {
			g.Send(m)
		}
	}
	logf("Surface closed")
	mu.Lock()
	delete(facs, c)
	mu.Unlock()
}

func addresses(port int) []string {
	var out []string
	if h, err := os.Hostname(); err == nil {
		out = append(out, fmt.Sprintf("http://%s:%d", h, port))
	}
	ifs, _ := net.Interfaces()
	for _, i := range ifs {
		if i.Flags&net.FlagUp == 0 || i.Flags&net.FlagLoopback != 0 {
			continue
		}
		as, _ := i.Addrs()
		for _, a := range as {
			if n, ok := a.(*net.IPNet); ok && n.IP.To4() != nil {
				out = append(out, fmt.Sprintf("http://%s:%d", n.IP, port))
			}
		}
	}
	return out
}

func main() {
	setupConsole()
	go func() {
		for l := range logCh {
			fmt.Print(l)
		}
	}()
	port := flag.Int("port", 8800, "port to listen on")
	flag.Parse()
	pin = loadPin()
	facCode = loadCode()
	iceReady := loadICE().api
	skinSub, _ := fs.Sub(skinFS, "skin")
	http.Handle("/skin/", http.StripPrefix("/skin/", cacheFor(http.FileServer(http.FS(skinSub)))))
	appSub, _ := fs.Sub(appFS, "app")
	http.Handle("/app/", http.StripPrefix("/app/", cacheFor(http.FileServer(http.FS(appSub)))))
	http.HandleFunc("/manifest.webmanifest", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/manifest+json")
		w.Write([]byte(manifest))
	})
	http.HandleFunc("/favicon.ico", func(w http.ResponseWriter, r *http.Request) {
		b, _ := appFS.ReadFile("app/igloo-remote.ico")
		w.Header().Set("Content-Type", "image/x-icon")
		w.Write(b)
	})
	http.HandleFunc("/ws", handleWS)
	http.HandleFunc("/script.json", func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Query().Get("code") != facCode {
			http.Error(w, "facilitator passcode needed", http.StatusForbidden)
			return
		}
		w.Header().Set("Content-Type", "application/json; charset=utf-8")
		w.Header().Set("Cache-Control", "no-store")
		w.Write(scriptJSON)
	})
	http.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/" {
			http.NotFound(w, r)
			return
		}
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		w.Header().Set("Cache-Control", "no-store")
		w.Write(dmPage)
	})
	fmt.Println("IGLOO REMOTE  -  trackpad, facilitator and DM screen for the Igloo games")
	fmt.Println("Leave this window open (you can minimise it).")
	fmt.Println()
	fmt.Println("On the Surface, open one of these in Edge (same network as this PC):")
	for _, a := range addresses(*port) {
		fmt.Println("   ", a)
	}
	fmt.Println()
	fmt.Println("Room PIN:", pin, "  (change it in igloo-remote-pin.txt next to this file)")
	fmt.Println("Facilitator screens need the facilitator passcode (set in igloo-remote-facilitator-code.txt).")
	fmt.Println("Tip: you can minimise this window. Clicking inside it no longer pauses it.")
	if iceReady {
		fmt.Println("ICE API is on (igloo-remote-ice.txt): the Surface can load the Launcher session when nothing is open.")
	}
	fmt.Println()
	if err := http.ListenAndServe(fmt.Sprintf(":%d", *port), nil); err != nil {
		fmt.Println("Could not start:", err)
		fmt.Println("Is Igloo Remote already running? Press Enter to close.")
		fmt.Scanln()
	}
}

func cacheFor(h http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "max-age=300")
		h.ServeHTTP(w, r)
	})
}
