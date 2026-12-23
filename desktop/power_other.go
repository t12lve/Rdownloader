//go:build !windows

package main

import (
	"os/exec"
	"runtime"
	"sync"
)

var (
	caffeinateMu  sync.Mutex
	caffeinateCmd *exec.Cmd
)

func setPreventSleep(enable bool) {
	if runtime.GOOS != "darwin" {
		return
	}
	caffeinateMu.Lock()
	defer caffeinateMu.Unlock()
	if enable {
		if caffeinateCmd == nil {
			cmd := exec.Command("caffeinate", "-i")
			if err := cmd.Start(); err == nil {
				caffeinateCmd = cmd
			}
		}
	} else if caffeinateCmd != nil {
		if caffeinateCmd.Process != nil {
			_ = caffeinateCmd.Process.Kill()
		}
		caffeinateCmd = nil
	}
}

func openDesktopWindow(url string) {
	if runtime.GOOS == "darwin" {
		// Try Chrome/Edge/Brave app mode if installed, otherwise default macOS browser
		for _, app := range []string{"Google Chrome", "Microsoft Edge", "Brave Browser"} {
			cmd := exec.Command("open", "-na", app, "--args", "--app="+url)
			if err := cmd.Start(); err == nil {
				return
			}
		}
		_ = exec.Command("open", url).Start()
		return
	}

	// Linux: try Chromium/Chrome/Brave/Edge app mode, fall back to xdg-open
	for _, bin := range []string{"chromium", "chromium-browser", "google-chrome", "brave-browser", "microsoft-edge"} {
		if path, err := exec.LookPath(bin); err == nil {
			cmd := exec.Command(path, "--app="+url)
			if err := cmd.Start(); err == nil {
				return
			}
		}
	}
	_ = exec.Command("xdg-open", url).Start()
}
