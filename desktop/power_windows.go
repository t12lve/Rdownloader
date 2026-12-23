//go:build windows

package main

import (
	"os/exec"
	"syscall"
)

const (
	esContinuous     = 0x80000000
	esSystemRequired = 0x00000001
)

func setPreventSleep(enable bool) {
	kernel32 := syscall.NewLazyDLL("kernel32.dll")
	proc := kernel32.NewProc("SetThreadExecutionState")
	if enable {
		_, _, _ = proc.Call(uintptr(esContinuous | esSystemRequired))
	} else {
		_, _, _ = proc.Call(uintptr(esContinuous))
	}
}

func openDesktopWindow(url string) {
	// Prefer chromeless desktop app mode via Edge or Chrome when installed
	appBrowsers := []string{
		`C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`,
		`C:\Program Files\Microsoft\Edge\Application\msedge.exe`,
		`C:\Program Files\Google\Chrome\Application\chrome.exe`,
		`C:\Program Files (x86)\Google\Chrome\Application\chrome.exe`,
		`C:\Program Files\BraveSoftware\Brave-Browser\Application\brave.exe`,
	}
	for _, bin := range appBrowsers {
		cmd := exec.Command(bin, "--app="+url, "--window-size=1360,860")
		if err := cmd.Start(); err == nil {
			return
		}
	}
	_ = exec.Command("rundll32", "url.dll,FileProtocolHandler", url).Start()
}
