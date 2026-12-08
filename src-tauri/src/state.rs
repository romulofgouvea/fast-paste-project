use std::path::PathBuf;
use std::sync::atomic::AtomicBool;
use std::sync::{Arc, Mutex, MutexGuard};

use lru::LruCache;
use rusqlite::Connection;

use crate::error::AppError;

pub struct AppState {
    pub db: Arc<Mutex<Connection>>,
    pub suppress_capture: Arc<AtomicBool>,
    pub master_key: [u8; 32],
    pub data_dir: PathBuf,
    pub current_hotkey: Mutex<String>,
    /// Cache LRU de miniaturas já decifradas (id → data URI): descarta a menos
    /// usada ao encher, em vez de zerar tudo.
    pub thumb_cache: Mutex<LruCache<i64, String>>,
    /// Janela em primeiro plano antes do FPaste abrir (para o auto-paste).
    pub last_focus: Mutex<Option<isize>>,
    pub auto_paste: Mutex<bool>,
}

/// Acesso aos mutexes do estado com erro tipado, no lugar do antigo
/// `state.db.lock().map_err(|_| "db lock poisoned")?` repetido em cada comando.
impl AppState {
    pub fn db(&self) -> Result<MutexGuard<'_, Connection>, AppError> {
        self.db.lock().map_err(|_| AppError::LockPoisoned("db"))
    }

    pub fn hotkey(&self) -> Result<MutexGuard<'_, String>, AppError> {
        self.current_hotkey
            .lock()
            .map_err(|_| AppError::LockPoisoned("hotkey"))
    }

    pub fn auto_paste(&self) -> Result<MutexGuard<'_, bool>, AppError> {
        self.auto_paste
            .lock()
            .map_err(|_| AppError::LockPoisoned("auto_paste"))
    }

    pub fn thumb_cache(&self) -> Result<MutexGuard<'_, LruCache<i64, String>>, AppError> {
        self.thumb_cache
            .lock()
            .map_err(|_| AppError::LockPoisoned("thumb_cache"))
    }
}
