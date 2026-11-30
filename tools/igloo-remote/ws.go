package main

// Minimal WebSocket (RFC 6455) server side: text messages, ping/pong, close.
import (
	"bufio"
	"crypto/sha1"
	"encoding/base64"
	"encoding/binary"
	"errors"
	"io"
	"net"
	"net/http"
	"strings"
	"sync"
)

type Conn struct {
	c  net.Conn
	rw *bufio.ReadWriter
	mu sync.Mutex
}

func upgrade(w http.ResponseWriter, r *http.Request) (*Conn, error) {
	if !strings.EqualFold(r.Header.Get("Upgrade"), "websocket") {
		return nil, errors.New("not a websocket request")
	}
	key := r.Header.Get("Sec-WebSocket-Key")
	if key == "" {
		return nil, errors.New("missing key")
	}
	h := sha1.Sum([]byte(key + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"))
	hj, ok := w.(http.Hijacker)
	if !ok {
		return nil, errors.New("no hijack")
	}
	c, rw, err := hj.Hijack()
	if err != nil {
		return nil, err
	}
	rw.WriteString("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: " +
		base64.StdEncoding.EncodeToString(h[:]) + "\r\n\r\n")
	if err := rw.Flush(); err != nil {
		c.Close()
		return nil, err
	}
	return &Conn{c: c, rw: rw}, nil
}

func (k *Conn) writeFrame(op byte, data []byte) error {
	k.mu.Lock()
	defer k.mu.Unlock()
	hdr := []byte{0x80 | op}
	n := len(data)
	switch {
	case n < 126:
		hdr = append(hdr, byte(n))
	case n < 65536:
		hdr = append(hdr, 126, byte(n>>8), byte(n))
	default:
		b := make([]byte, 8)
		binary.BigEndian.PutUint64(b, uint64(n))
		hdr = append(hdr, 127)
		hdr = append(hdr, b...)
	}
	if _, err := k.rw.Write(hdr); err != nil {
		return err
	}
	if _, err := k.rw.Write(data); err != nil {
		return err
	}
	return k.rw.Flush()
}

func (k *Conn) Send(s string) error { return k.writeFrame(1, []byte(s)) }
func (k *Conn) Close()             { k.writeFrame(8, nil); k.c.Close() }

// Read returns the next complete text message.
func (k *Conn) Read() (string, error) {
	var msg []byte
	for {
		h := make([]byte, 2)
		if _, err := io.ReadFull(k.rw, h); err != nil {
			return "", err
		}
		fin, op, masked := h[0]&0x80 != 0, h[0]&0x0f, h[1]&0x80 != 0
		n := uint64(h[1] & 0x7f)
		if n == 126 {
			b := make([]byte, 2)
			if _, err := io.ReadFull(k.rw, b); err != nil {
				return "", err
			}
			n = uint64(binary.BigEndian.Uint16(b))
		} else if n == 127 {
			b := make([]byte, 8)
			if _, err := io.ReadFull(k.rw, b); err != nil {
				return "", err
			}
			n = binary.BigEndian.Uint64(b)
		}
		if n > 4<<20 {
			return "", errors.New("frame too large")
		}
		var mask [4]byte
		if masked {
			if _, err := io.ReadFull(k.rw, mask[:]); err != nil {
				return "", err
			}
		}
		data := make([]byte, n)
		if _, err := io.ReadFull(k.rw, data); err != nil {
			return "", err
		}
		if masked {
			for i := range data {
				data[i] ^= mask[i%4]
			}
		}
		switch op {
		case 8:
			return "", io.EOF
		case 9:
			k.writeFrame(10, data)
			continue
		case 10:
			continue
		}
		msg = append(msg, data...)
		if fin {
			return string(msg), nil
		}
	}
}
