#[cfg(any(target_os = "macos", target_os = "linux"))]
use std::process::{Child, Command};

/// Garde système multiplateforme empêchant la mise en veille et le verrouillage écran à la demande.
pub struct PowerGuard {
    active: bool,
    #[cfg(any(target_os = "macos", target_os = "linux"))]
    helper: Option<Child>,
}

impl Default for PowerGuard {
    fn default() -> Self {
        Self::new()
    }
}

impl PowerGuard {
    pub fn new() -> Self {
        Self {
            active: false,
            #[cfg(any(target_os = "macos", target_os = "linux"))]
            helper: None,
        }
    }

    pub fn is_active(&self) -> bool {
        self.active
    }

    /// Active ou désactive le maintien éveillé (écran + session) selon la demande utilisateur.
    pub fn set_keep_awake(&mut self, enable: bool) {
        if self.active == enable {
            return;
        }
        if enable {
            self.acquire();
        } else {
            self.release();
        }
    }

    #[cfg(target_os = "windows")]
    fn acquire(&mut self) {
        // ES_CONTINUOUS (0x80000000) | ES_SYSTEM_REQUIRED (0x00000001) | ES_DISPLAY_REQUIRED (0x00000002)
        #[link(name = "kernel32")]
        unsafe extern "system" {
            fn SetThreadExecutionState(es_flags: u32) -> u32;
        }
        unsafe {
            SetThreadExecutionState(0x8000_0000 | 0x0000_0001 | 0x0000_0002);
        }
        self.active = true;
    }

    #[cfg(target_os = "windows")]
    fn release(&mut self) {
        #[link(name = "kernel32")]
        unsafe extern "system" {
            fn SetThreadExecutionState(es_flags: u32) -> u32;
        }
        unsafe {
            SetThreadExecutionState(0x8000_0000);
        }
        self.active = false;
    }

    #[cfg(target_os = "macos")]
    fn acquire(&mut self) {
        // caffeinate -d -i -u empêche la veille système, écran et verrouillage sur macOS
        if let Ok(child) = Command::new("caffeinate")
            .args(["-d", "-i", "-u"])
            .spawn()
        {
            self.helper = Some(child);
            self.active = true;
        }
    }

    #[cfg(target_os = "linux")]
    fn acquire(&mut self) {
        // systemd-inhibit couvre GNOME, KDE Plasma et XFCE sans dépendance supplémentaire
        if let Ok(child) = Command::new("systemd-inhibit")
            .args([
                "--what=idle:sleep",
                "--who=RDownloader",
                "--why=Téléchargements actifs en cours",
                "sleep",
                "infinity",
            ])
            .spawn()
        {
            self.helper = Some(child);
            self.active = true;
        }
    }

    #[cfg(any(target_os = "macos", target_os = "linux"))]
    fn release(&mut self) {
        if let Some(mut child) = self.helper.take() {
            let _ = child.kill();
            let _ = child.wait();
        }
        self.active = false;
    }
}

impl Drop for PowerGuard {
    fn drop(&mut self) {
        self.release();
    }
}
