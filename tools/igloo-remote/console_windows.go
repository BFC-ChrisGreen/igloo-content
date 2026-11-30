//go:build windows

package main

import "syscall"

// Windows "QuickEdit" lets a click in the console start a text selection, which freezes
// any program that writes to that console until the selection ends. Turn it off.
func setupConsole() {
	k := syscall.NewLazyDLL("kernel32.dll")
	getStd, getMode, setMode, setTitle := k.NewProc("GetStdHandle"), k.NewProc("GetConsoleMode"), k.NewProc("SetConsoleMode"), k.NewProc("SetConsoleTitleW")
	const stdInput = ^uintptr(9) // (DWORD)-10
	h, _, _ := getStd.Call(stdInput)
	var mode uint32
	if r, _, _ := getMode.Call(h, uintptr(unsafePointer(&mode))); r != 0 {
		const quickEdit, extended = 0x0040, 0x0080
		setMode.Call(h, uintptr((mode&^quickEdit)|extended))
	}
	if t, err := syscall.UTF16PtrFromString("Igloo Remote"); err == nil {
		setTitle.Call(uintptr(unsafePointer(t)))
	}
}
