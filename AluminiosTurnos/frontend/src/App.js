import React, { useState, useEffect, useRef } from 'react';
import './App.css';

const API_URL = 'http://10.25.1.150:3001';
const REFRESH_INTERVAL = 2000;

/*const playCallSound = () => {
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    const ctx = new AudioContext();
    const playTone = (frequency, startTime, duration) => {
      const oscillator = ctx.createOscillator();
      const gainNode = ctx.createGain();
      oscillator.connect(gainNode);
      gainNode.connect(ctx.destination);
      oscillator.type = 'triangle';
      oscillator.frequency.setValueAtTime(frequency, startTime);
      gainNode.gain.setValueAtTime(1.0, startTime);
      gainNode.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
      oscillator.start(startTime);
      oscillator.stop(startTime + duration);
    };
    const now = ctx.currentTime;
    playTone(880,  now,        0.25);
    playTone(1108, now + 0.28, 0.25);
    playTone(1320, now + 0.56, 0.45);
  } catch (e) {
    console.warn('No se pudo reproducir el sonido:', e);
  }
};*/

const playCallSound = () => {
  try {
    const audio = new Audio('/notification.mp3');
    audio.volume = 1.0;
    audio.play().catch(e => console.warn('No se pudo reproducir el sonido:', e));
  } catch (e) {
    console.warn('No se pudo reproducir el sonido:', e);
  }
};

const Header = ({ variant = 'light' }) => (
  <div className={`header ${variant === 'dark' ? 'header-dark' : ''}`}>
    <div className="header-content">
      <img src="/logo.png" alt="Aluminios del Uruguay" className="header-logo-img" style={{ height: '120px', objectFit: 'contain' }} />
    </div>
  </div>
);

const LoginView = ({ usuario, password, setUsuario, setPassword, handleLogin, loginError }) => (
  <div className="view-container view-login">
    <div className="card card-login">
      <Header />
      <div className="login-box">
        <svg className="icon-large" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h7a3 3 0 013 3v1" />
        </svg>
        <h2 className="login-title">Iniciar Sesión</h2>
        <p className="login-subtitle">Ingrese sus credenciales</p>
      </div>
      <div>
        <input type="text" value={usuario} onChange={(e) => setUsuario(e.target.value)} placeholder="Usuario" className="input-text" autoFocus />
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} onKeyPress={(e) => e.key === 'Enter' && handleLogin(e)} placeholder="Contraseña" className="input-text" />
        {loginError && <div className="error-message">{loginError}</div>}
        <button onClick={handleLogin} className="btn btn-primary btn-large">Ingresar</button>
      </div>
    </div>
  </div>
);

const ClientView = ({ takeNumber, showTicket }) => (
  <div className="view-container view-client">
    <div className="card card-client">
      <Header />
      <div className="client-header">
        <svg className="icon-large" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
        </svg>
        <h2 className="client-title">Sistema de Turnos</h2>
        <p className="client-subtitle">Seleccione su tipo de servicio</p>
      </div>
      <div className="button-grid">
        <button onClick={() => takeNumber('with')} className="btn btn-with-account">
          <svg className="icon-xl" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span className="btn-text-lg">Cliente</span>
          <span className="btn-text-lg">CON Cuenta</span>
        </button>
        <button onClick={() => takeNumber('without')} className="btn btn-without-account">
          <svg className="icon-xl" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
          </svg>
          <span className="btn-text-lg">Cliente</span>
          <span className="btn-text-lg">SIN Cuenta</span>
        </button>
      </div>
      {showTicket && (
        <div className={`ticket ${showTicket.type === 'with' ? 'ticket-with' : 'ticket-without'}`}>
          <p className="ticket-label">Su número es:</p>
          <p className="ticket-number">{showTicket.type === 'with' ? 'C' : 'S'}-{showTicket.number}</p>
          <p className="ticket-type">{showTicket.type === 'with' ? 'Con Cuenta' : 'Sin Cuenta'}</p>
          <p className="ticket-footer">Por favor espere a ser llamado</p>
        </div>
      )}
    </div>
  </div>
);

const SellerView = ({ loggedInVendor, handleLogout, numeroActual, queueWithAccount, queueWithoutAccount, callNext, repeatCurrent, skipCurrent, calledNumbers }) => {
  const [showCambiarPass, setShowCambiarPass] = useState(false);
  const [passForm, setPassForm] = useState({ password_actual: '', password_nueva: '', password_confirmar: '' });
  const [passError, setPassError] = useState('');
  const [passSuccess, setPassSuccess] = useState('');
  const [passLoading, setPassLoading] = useState(false);

  const handlePassChange = (e) => {
    setPassForm({ ...passForm, [e.target.name]: e.target.value });
    setPassError('');
    setPassSuccess('');
  };

  const handleCambiarPass = async (e) => {
    e.preventDefault();
    setPassError('');
    setPassSuccess('');
    if (!passForm.password_actual || !passForm.password_nueva || !passForm.password_confirmar) {
      setPassError('Todos los campos son obligatorios');
      return;
    }
    if (passForm.password_nueva !== passForm.password_confirmar) {
      setPassError('La nueva contraseña no coincide');
      return;
    }
    if (passForm.password_nueva.length < 4) {
      setPassError('La contraseña debe tener al menos 4 caracteres');
      return;
    }
    setPassLoading(true);
    try {
      const response = await fetch(`${API_URL}/api/auth/cambiar-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ usuario: loggedInVendor.usuario, password_actual: passForm.password_actual, password_nueva: passForm.password_nueva })
      });
      const data = await response.json();
      if (data.success) {
        setPassSuccess('✔ Contraseña cambiada exitosamente');
        setPassForm({ password_actual: '', password_nueva: '', password_confirmar: '' });
        setTimeout(() => { setShowCambiarPass(false); setPassSuccess(''); }, 2000);
      } else {
        setPassError(data.message || 'Error al cambiar la contraseña');
      }
    } catch (err) {
      setPassError('Error de conexión con el servidor');
    } finally {
      setPassLoading(false);
    }
  };

  return (
    <div className="view-container view-seller">
      <div className="card card-seller">
        <div className="seller-header">
          <h1 className="seller-title">
            <svg className="icon-md" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
            Panel de Vendedor
          </h1>
          <div className="seller-header-right">
            <div className="vendor-badge">
              <p className="vendor-label">Vendedor:</p>
              <p className="vendor-name">{loggedInVendor?.nombre}</p>
              <p className="vendor-username">@{loggedInVendor?.usuario}</p>
            </div>
            <button onClick={() => setShowCambiarPass(!showCambiarPass)} className="btn btn-secondary btn-small">
              <svg className="icon-sm" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
              </svg>
              Cambiar Contraseña
            </button>
            <button onClick={() => { window.history.pushState({}, '', '/Historial'); window.dispatchEvent(new PopStateEvent('popstate')); }} className="btn btn-secondary btn-small">
              Historial
            </button>
            <button onClick={handleLogout} className="btn btn-secondary btn-small">
              <svg className="icon-sm" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
              Salir
            </button>
            <div className="header-logo-small">
              <img src="/logo.png" alt="Aluminios del Uruguay" style={{ height: '36px', objectFit: 'contain' }} />
            </div>
          </div>
        </div>

        {showCambiarPass && (
          <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '0.75rem', padding: '1.25rem', marginBottom: '1.5rem' }}>
            <h3 style={{ margin: '0 0 1rem 0', fontSize: '1rem', fontWeight: 600, color: '#1e293b' }}>Cambiar Contraseña</h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.75rem' }}>
              <input type="password" name="password_actual" value={passForm.password_actual} onChange={handlePassChange} placeholder="Contraseña actual" className="input-text" style={{ margin: 0 }} />
              <input type="password" name="password_nueva" value={passForm.password_nueva} onChange={handlePassChange} placeholder="Nueva contraseña" className="input-text" style={{ margin: 0 }} />
              <input type="password" name="password_confirmar" value={passForm.password_confirmar} onChange={handlePassChange} placeholder="Confirmar nueva" className="input-text" style={{ margin: 0 }} />
            </div>
            {passError && <div className="error-message" style={{ marginTop: '0.5rem' }}>{passError}</div>}
            {passSuccess && <div style={{ background: '#d1fae5', border: '1px solid #34d399', color: '#065f46', padding: '0.5rem 0.75rem', borderRadius: '0.4rem', marginTop: '0.5rem', fontWeight: 600 }}>{passSuccess}</div>}
            <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.75rem' }}>
              <button onClick={handleCambiarPass} disabled={passLoading} className="btn btn-primary btn-small">{passLoading ? 'Guardando...' : 'Guardar'}</button>
              <button onClick={() => { setShowCambiarPass(false); setPassForm({ password_actual: '', password_nueva: '', password_confirmar: '' }); setPassError(''); }} className="btn btn-secondary btn-small">Cancelar</button>
            </div>
          </div>
        )}

        <div className="current-number-box">
          <p className="current-label">Número Actual:</p>
          <div className="current-display">
            <p className="current-number">{numeroActual ? `${numeroActual.type === 'with' ? 'C' : 'S'}-${numeroActual.number}` : '--'}</p>
            {numeroActual && (
              <div className="current-type">
                <p className="current-type-text">{numeroActual.type === 'with' ? 'Con Cuenta' : 'Sin Cuenta'}</p>
              </div>
            )}
          </div>
        </div>

        <div className="queue-controls">
          <div className="queue-box queue-with">
            <h3 className="queue-title">
              <svg className="icon-sm" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              Con Cuenta ({queueWithAccount.length})
            </h3>
            <button onClick={() => callNext('with')} disabled={queueWithAccount.length === 0} className="btn btn-call btn-call-with">
              <svg className="icon-md" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
              </svg>
              <span>Llamar Siguiente</span>
              <span className="queue-count">({queueWithAccount.length} en espera)</span>
            </button>
          </div>
          <div className="queue-box queue-without">
            <h3 className="queue-title queue-title-gray">
              <svg className="icon-sm" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
              Sin Cuenta ({queueWithoutAccount.length})
            </h3>
            <button onClick={() => callNext('without')} disabled={queueWithoutAccount.length === 0} className="btn btn-call btn-call-without">
              <svg className="icon-md" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
              </svg>
              <span>Llamar Siguiente</span>
              <span className="queue-count">({queueWithoutAccount.length} en espera)</span>
            </button>
          </div>
        </div>

        <div className="action-buttons">
          <button onClick={repeatCurrent} disabled={!numeroActual} className="btn btn-repeat">
            <svg className="icon-sm" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            Repetir Llamado
          </button>
          <button onClick={skipCurrent} disabled={!numeroActual} className="btn btn-skip">
            <svg className="icon-sm" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 5l7 7-7 7M5 5l7 7-7 7" />
            </svg>
            Posponer
          </button>
        </div>

        <div className="queues-display">
          <div className="queue-list queue-list-with">
            <h2 className="queue-list-title">
              <svg className="icon-sm" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              Cola Con Cuenta
            </h2>
            {queueWithAccount.length > 0 ? (
              <div className="queue-numbers">
                {queueWithAccount.map((item, idx) => <div key={idx} className="queue-number queue-number-with">C-{item.number}</div>)}
              </div>
            ) : <p className="queue-empty">Sin clientes</p>}
          </div>
          <div className="queue-list queue-list-without">
            <h2 className="queue-list-title queue-list-title-gray">
              <svg className="icon-sm" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
              Cola Sin Cuenta
            </h2>
            {queueWithoutAccount.length > 0 ? (
              <div className="queue-numbers">
                {queueWithoutAccount.map((item, idx) => <div key={idx} className="queue-number queue-number-without">S-{item.number}</div>)}
              </div>
            ) : <p className="queue-empty">Sin clientes</p>}
          </div>
        </div>

        {calledNumbers.length > 0 && (
          <div className="called-history">
            <h2 className="called-title">Últimos Llamados</h2>
            <div className="called-list">
              {calledNumbers.map((item, idx) => (
                <div key={idx} className={`called-item ${item.type === 'with' ? 'called-with' : 'called-without'}`}>
                  <span className="called-number">{item.type === 'with' ? 'C' : 'S'}-{item.number}</span>
                  <span className="called-vendor">por {item.vendor}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

const DisplayView = ({ numeroActual, queueWithAccount, queueWithoutAccount, calledNumbers, flashDisplay }) => {
  const [mensaje, setMensaje] = useState({ texto: '', activo: false });
  useEffect(() => {
    const fetch_ = async () => {
      try {
        const r = await fetch(API_URL + "/api/mensaje-display");
        const d = await r.json();
        if (d.success) setMensaje(d.mensaje);
      } catch(e) {}
    };
    fetch_(); const t = setInterval(fetch_, 8000); return () => clearInterval(t);
  }, []);
  return (
  <div className="view-container view-display">
    <div className="display-content">
      <Header variant="dark" />
      {mensaje.activo && mensaje.texto && (
        <div style={{background:'#f59e0b',color:'#000',textAlign:'center',padding:'10px 24px',fontSize:20,fontWeight:700,letterSpacing:0.3}}>
          {mensaje.texto}
        </div>
      )}
      <h2 className="display-title">Número Actual</h2>
      <div className="display-main">
        <p className={`display-number ${flashDisplay ? 'display-flash' : ''} ${numeroActual && numeroActual.type === 'with' ? 'display-number-with' : numeroActual && numeroActual.type === 'without' ? 'display-number-without' : ''}`}>
          {numeroActual ? `${numeroActual.type === 'with' ? 'C' : 'S'}-${numeroActual.number}` : '--'}
        </p>
        {numeroActual && (
          <p className={`display-type ${numeroActual.type === 'with' ? 'display-type-with' : 'display-type-without'}`}>
            {numeroActual.type === 'with' ? 'Con Cuenta' : 'Sin Cuenta'}
          </p>
        )}
      </div>
      <div className="display-queues">
        <div className="display-queue display-queue-with">
          <div className="display-queue-header">
            <svg className="icon-md" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <h3>Próximos Con Cuenta</h3>
          </div>
          {queueWithAccount.length > 0 ? (
            <div className="display-queue-numbers">
              {queueWithAccount.slice(0, 5).map((item, idx) => <div key={idx} className="display-queue-number display-queue-number-with">C-{item.number}</div>)}
            </div>
          ) : <p className="display-queue-empty">Sin clientes en espera</p>}
        </div>
        <div className="display-queue display-queue-without">
          <div className="display-queue-header">
            <svg className="icon-md" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
            <h3>Próximos Sin Cuenta</h3>
          </div>
          {queueWithoutAccount.length > 0 ? (
            <div className="display-queue-numbers">
              {queueWithoutAccount.slice(0, 5).map((item, idx) => <div key={idx} className="display-queue-number display-queue-number-without">S-{item.number}</div>)}
            </div>
          ) : <p className="display-queue-empty">Sin clientes en espera</p>}
        </div>
      </div>
      {calledNumbers.length > 0 && (
        <div className="display-called">
          <p className="display-called-title">Últimos llamados:</p>
          <div className="display-called-list">
            {calledNumbers.slice(0, 3).map((item, idx) => (
              <div key={idx} className={`display-called-number ${item.type === 'with' ? 'display-called-with' : 'display-called-without'}`}>
                {item.type === 'with' ? 'C' : 'S'}-{item.number}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  </div>
  );
};

const AdminView = ({ loggedInVendor, handleLogout, navigateTo }) => {
  const [form, setForm] = useState({ nombre: '', usuario: '', password: '', email: '', rol: 'vendedor' });
  const [adminError, setAdminError] = useState('');
  const [adminSuccess, setAdminSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const [frases, setFrases] = useState([]);
  const [nuevaFrase, setNuevaFrase] = useState('');
  const [frasesMsg, setFrasesMsg] = useState('');

  // Helper para obtener headers con token JWT
  const authHeaders = () => ({
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${sessionStorage.getItem('auth_token')}`
  });

  const cargarFrases = async () => {
    try {
      const r = await fetch(API_URL + '/api/frases-display');
      const d = await r.json();
      if (d.success) setFrases(d.frases);
    } catch(e) {}
  };

  useEffect(() => { cargarFrases(); }, []);

  const agregarFrase = async () => {
    if (!nuevaFrase.trim()) return;
    try {
      const r = await fetch(API_URL + '/api/frases-display', {
        method: 'POST', headers: authHeaders(),
        body: JSON.stringify({ texto: nuevaFrase.trim() })
      });
      const d = await r.json();
      if (d.success) { setNuevaFrase(''); cargarFrases(); setFrasesMsg('Frase agregada'); }
      else setFrasesMsg(d.error || d.message || 'Error');
    } catch(e) { setFrasesMsg('Error de conexion'); }
    setTimeout(() => setFrasesMsg(''), 2500);
  };

  const activarFrase = async (id) => {
    try {
      await fetch(API_URL + '/api/frases-display/' + id + '/activar', { method: 'PUT', headers: authHeaders() });
      cargarFrases();
    } catch(e) {}
  };

  const desactivarTodas = async () => {
    try {
      await fetch(API_URL + '/api/frases-display/desactivar', { method: 'PUT', headers: authHeaders() });
      cargarFrases();
    } catch(e) {}
  };

  const eliminarFrase = async (id) => {
    try {
      await fetch(API_URL + '/api/frases-display/' + id, { method: 'DELETE', headers: authHeaders() });
      cargarFrases();
    } catch(e) {}
  };

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    setAdminError(''); setAdminSuccess('');
  };

  const handleCrear = async (e) => {
    e.preventDefault();
    setAdminError(''); setAdminSuccess('');
    if (!form.nombre.trim() || !form.usuario.trim() || !form.password.trim()) {
      setAdminError('Nombre, usuario y contraseña son obligatorios'); return;
    }
    setLoading(true);
    try {
      const response = await fetch(`${API_URL}/api/auth/crear-vendedor`, {
        method: 'POST', headers: authHeaders(), body: JSON.stringify(form)
      });
      const data = await response.json();
      if (data.success) {
        setAdminSuccess(`✔ Usuario "${form.usuario}" creado exitosamente (rol: ${form.rol})`);
        setForm({ nombre: '', usuario: '', password: '', email: '', rol: 'vendedor' });
      } else { setAdminError(data.message || 'Error al crear el usuario'); }
    } catch (err) { setAdminError('Error de conexión con el servidor'); }
    finally { setLoading(false); }
  };

  return (
    <div className="view-container view-login">
      <div className="card card-login" style={{ maxWidth: '32rem' }}>
        {/* Header con info del admin y botón logout */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem', padding: '0.75rem 1rem', background: '#f1f5f9', borderRadius: '0.5rem', border: '1px solid #e2e8f0' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <img src="/logo.png" alt="Aluminios" style={{ height: '36px', objectFit: 'contain' }} />
            <div>
              <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#1e293b' }}>{loggedInVendor?.nombre}</div>
              <div style={{ fontSize: '0.7rem', color: '#64748b' }}>@{loggedInVendor?.usuario}</div>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ background: '#7c3aed', color: '#fff', fontSize: '0.7rem', fontWeight: 700, padding: '2px 10px', borderRadius: 20, textTransform: 'uppercase', letterSpacing: 0.5 }}>Admin</span>
            <button onClick={handleLogout} className="btn btn-secondary btn-small">Salir</button>
          </div>
        </div>

        <div className="login-box">
          <svg className="icon-large" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
          </svg>
          <h2 className="login-title">Panel Administrador</h2>
          <p className="login-subtitle">Gestión de usuarios y configuración</p>
        </div>

        {/* Mensajes Display */}
        <div style={{background:'#f8fafc',border:'1px solid #e2e8f0',borderRadius:10,padding:'1rem 1.25rem',marginBottom:'1rem'}}>
          <div style={{fontSize:'0.875rem',fontWeight:700,color:'#1e293b',marginBottom:'0.75rem'}}>Mensajes en /Display</div>
          <div style={{display:'flex',gap:8,marginBottom:'0.75rem'}}>
            <input
              type="text" value={nuevaFrase} onChange={e => setNuevaFrase(e.target.value)}
              onKeyPress={e => e.key === 'Enter' && agregarFrase()}
              placeholder="Nueva frase..."
              style={{flex:1,padding:'0.45rem 0.75rem',borderRadius:6,border:'1px solid #cbd5e1',fontSize:'0.875rem',fontFamily:'inherit'}}
            />
            <button onClick={agregarFrase} className="btn btn-primary btn-small" style={{padding:'6px 16px',whiteSpace:'nowrap'}}>Agregar</button>
          </div>
          {frasesMsg && <div style={{fontSize:'0.8rem',color:'#16a34a',fontWeight:600,marginBottom:'0.5rem'}}>{frasesMsg}</div>}
          {frases.length === 0 ? (
            <div style={{fontSize:'0.8rem',color:'#94a3b8',textAlign:'center',padding:'12px 0'}}>Sin frases guardadas</div>
          ) : (
            <div style={{display:'flex',flexDirection:'column',gap:6,maxHeight:220,overflowY:'auto'}}>
              {frases.map(f => (
                <div key={f.id} style={{display:'flex',alignItems:'center',gap:8,background:f.activa?'#dcfce7':'#fff',border:'1px solid '+(f.activa?'#16a34a':'#e2e8f0'),borderRadius:7,padding:'6px 10px'}}>
                  <div style={{flex:1,fontSize:'0.85rem',color:'#1e293b',wordBreak:'break-word'}}>{f.texto}</div>
                  <div style={{display:'flex',gap:6,flexShrink:0}}>
                    {f.activa ? (
                      <button onClick={desactivarTodas} style={{background:'#16a34a',color:'#fff',border:'none',borderRadius:5,padding:'3px 10px',cursor:'pointer',fontSize:'0.75rem',fontWeight:600}}>Activa</button>
                    ) : (
                      <button onClick={() => activarFrase(f.id)} style={{background:'#e2e8f0',color:'#334155',border:'none',borderRadius:5,padding:'3px 10px',cursor:'pointer',fontSize:'0.75rem'}}>Activar</button>
                    )}
                    <button onClick={() => eliminarFrase(f.id)} style={{background:'#fee2e2',color:'#991b1b',border:'none',borderRadius:5,padding:'3px 8px',cursor:'pointer',fontSize:'0.75rem'}}>X</button>
                  </div>
                </div>
              ))}
            </div>
          )}
          <div style={{fontSize:'0.75rem',color:'#94a3b8',marginTop:'0.5rem'}}>
            Solo una frase puede estar activa a la vez. La frase activa se muestra en /Display.
          </div>
        </div>

        {/* Crear usuario */}
        <div>
          <div style={{ fontSize: '0.875rem', fontWeight: 700, color: '#1e293b', marginBottom: '0.75rem' }}>Crear Usuario</div>
          <input type="text" name="nombre" value={form.nombre} onChange={handleChange} placeholder="Nombre completo *" className="input-text" />
          <input type="text" name="usuario" value={form.usuario} onChange={handleChange} placeholder="Usuario *" className="input-text" />
          <input type="password" name="password" value={form.password} onChange={handleChange} placeholder="Contraseña *" className="input-text" />
          <input type="email" name="email" value={form.email} onChange={handleChange} placeholder="Email (opcional)" className="input-text" />
          <select name="rol" value={form.rol} onChange={handleChange} className="input-text">
            <option value="vendedor">Vendedor</option>
            <option value="admin">Administrador</option>
          </select>
          {adminError && <div className="error-message">{adminError}</div>}
          {adminSuccess && <div style={{ background: '#d1fae5', border: '2px solid #34d399', color: '#065f46', padding: '0.75rem', borderRadius: '0.5rem', marginBottom: '1rem', textAlign: 'center', fontWeight: 600 }}>{adminSuccess}</div>}
          <button onClick={handleCrear} disabled={loading} className="btn btn-primary btn-large">{loading ? 'Creando...' : 'Crear Usuario'}</button>
          <button onClick={() => navigateTo('/Historial')} className="btn btn-secondary btn-large" style={{ marginTop: '0.75rem' }}>Ver Historial del Dia</button>
          <button onClick={() => navigateTo('/Status')} className="btn btn-secondary btn-large" style={{ marginTop: '0.5rem' }}>Estado del Sistema</button>
        </div>
      </div>
    </div>
  );
};


const ESTADO_CONFIG = {
  'ingresado':      { rowBg: '#dbeafe', estadoBg: '#2563eb', label: 'Ingresado' },
  'preparando':     { rowBg: '#f1f5f9', estadoBg: '#94a3b8', label: 'Preparando' },
  'pasar por caja': { rowBg: '#dcfce7', estadoBg: '#16a34a', label: 'Pasar por Caja' },
};
const getEstadoConfig = (estado) => {
  if (!estado) return { rowBg: '#f1f5f9', estadoBg: '#64748b', label: '-' };
  return ESTADO_CONFIG[estado.toLowerCase()] || { rowBg: '#f1f5f9', estadoBg: '#64748b', label: estado };
};
const MostradorView = () => {
  const [pedidos, setPedidos] = useState([]);
  const [ua, setUa] = useState(null);
  const [err, setErr] = useState(null);
  const load = async () => {
    try {
      const r = await fetch(API_URL + '/api/pedidos/mostrador');
      const d = await r.json();
      if (d.success) { setPedidos(d.pedidos); setUa(new Date()); setErr(null); }
    } catch(e) { setErr('Sin conexion'); }
  };
  useEffect(() => { load(); const t = setInterval(load, REFRESH_INTERVAL); return () => clearInterval(t); }, []);
  const cnt = (k) => pedidos.filter(p => p.Estado && p.Estado.toLowerCase() === k).length;
  return (
    <div style={{minHeight:'100vh',background:'#f8fafc',fontFamily:'Segoe UI,Arial,sans-serif',display:'flex',flexDirection:'column'}}>
      <div style={{background:'#1e3a5f',padding:'12px 28px',display:'flex',alignItems:'center',justifyContent:'space-between'}}>
        <div style={{display:'flex',alignItems:'center',gap:16}}>
          <img src="/logo.png" alt="Aluminios" style={{height:'52px',objectFit:'contain'}} />
          <div>
            <div style={{fontSize:20,fontWeight:700,color:'#fff'}}>Aluminios del Uruguay</div>
            <div style={{fontSize:12,color:'#93c5fd'}}>Estado de Pedidos - Mostrador</div>
          </div>
        </div>
        <div style={{display:'flex',gap:12,alignItems:'center'}}>
          {err && <div style={{background:'#7f1d1d',color:'#fca5a5',padding:'5px 12px',borderRadius:6,fontSize:13}}>{err}</div>}
          {ua && <div style={{fontSize:12,color:'#93c5fd'}}>{ua.toLocaleTimeString('es-UY')}</div>}
        </div>
      </div>
      <div style={{display:'flex',gap:12,padding:'14px 28px 10px',background:'#f1f5f9',borderBottom:'1px solid #e2e8f0'}}>
        {Object.entries(ESTADO_CONFIG).map(([k,cfg]) => (
          <div key={k} style={{display:'flex',alignItems:'center',gap:10,background:'#fff',border:'2px solid '+cfg.estadoBg,borderRadius:8,padding:'8px 18px'}}>
            <div style={{width:14,height:14,borderRadius:3,background:cfg.estadoBg}} />
            <span style={{fontSize:14,color:'#334155',fontWeight:500}}>{cfg.label}</span>
            <span style={{fontSize:22,fontWeight:800,color:cfg.estadoBg,minWidth:28,textAlign:'center'}}>{cnt(k)}</span>
          </div>
        ))}
        <div style={{marginLeft:'auto',display:'flex',alignItems:'center',gap:10,background:'#fff',border:'2px solid #94a3b8',borderRadius:8,padding:'8px 18px'}}>
          <span style={{fontSize:14,color:'#64748b',fontWeight:500}}>Total</span>
          <span style={{fontSize:22,fontWeight:800,color:'#1e3a5f'}}>{pedidos.length}</span>
        </div>
      </div>
      <div style={{flex:1,padding:'16px 28px 28px',overflow:'auto'}}>
        {pedidos.length === 0 ? (
          <div style={{textAlign:'center',padding:'80px 0',color:'#94a3b8',fontSize:20}}>
            {err ? 'Error al cargar' : 'No hay pedidos'}
          </div>
        ) : (
          <div style={{borderRadius:10,overflow:'hidden',border:'1px solid #cbd5e1',boxShadow:'0 2px 12px rgba(0,0,0,0.08)'}}>
            <table style={{width:'100%',borderCollapse:'collapse',fontSize:15}}>
              <thead>
                <tr style={{background:'#1e3a5f'}}>
                  {[['Vendedor','left'],['Cliente','left'],['N Pedido','center'],['Estado','center']].map(([col,al]) => (
                    <th key={col} style={{padding:'13px 20px',textAlign:al,color:'#bfdbfe',fontWeight:700,fontSize:20,textTransform:'uppercase',letterSpacing:1}}>{col}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {pedidos.map((p,i) => {
                  const cfg = getEstadoConfig(p.Estado);
                  return (
                    <tr key={i} style={{background:cfg.rowBg,borderBottom:'1px solid rgba(0,0,0,0.06)'}}>
                      <td style={{padding:'12px 20px',fontWeight:700,color:'#1e3a5f',fontSize:22}}>{p.numerador_VD||'-'}</td>
                      <td style={{padding:'12px 20px',color:'#1e293b',fontSize:22}}>{p.Cliente||'-'}</td>
                      <td style={{padding:'12px 20px',textAlign:'center',fontWeight:700,fontSize:24,color:'#1e293b'}}>{p.nro_pedido}</td>
                      <td style={{padding:'10px 20px',textAlign:'center'}}>
                        <span style={{display:'inline-block',background:cfg.estadoBg,color:'#fff',borderRadius:20,padding:'8px 22px',fontSize:20,fontWeight:700}}>
                          {cfg.label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};


// ============================================
// STATUS DEL SISTEMA
// ============================================
const StatusView = () => {
  const [status, setStatus] = useState(null);
  const [lastCheck, setLastCheck] = useState(null);

  const check = async () => {
    try {
      const r = await fetch(API_URL + "/api/status");
      const d = await r.json();
      setStatus(d);
    } catch(e) {
      setStatus({ success: false, estado: "sin conexion", error: e.message });
    }
    setLastCheck(new Date());
  };
  useEffect(() => { check(); const t = setInterval(check, 10000); return () => clearInterval(t); }, []);

  const fmtUptime = (s) => {
    if (!s) return "---";
    const h = Math.floor(s/3600), m = Math.floor((s%3600)/60), ss = s%60;
    return h + "h " + m + "m " + ss + "s";
  };
  const fmtFecha = (f) => f ? new Date(f).toLocaleString("es-UY") : "Sin registro";
  const online = status && status.success;

  return (
    <div style={{minHeight:"100vh",background:"#0f172a",color:"#f1f5f9",fontFamily:"Segoe UI,Arial,sans-serif",display:"flex",flexDirection:"column"}}>
      <div style={{background:"#1e293b",borderBottom:"3px solid "+(online?"#22c55e":"#ef4444"),padding:"12px 24px",display:"flex",alignItems:"center",justifyContent:"space-between"}}>
        <div style={{display:"flex",alignItems:"center",gap:14}}>
          <img src="/logo.png" alt="Aluminios" style={{height:"46px",objectFit:"contain"}} />
          <div>
            <div style={{fontSize:17,fontWeight:700}}>Estado del Sistema</div>
            <div style={{fontSize:11,color:"#94a3b8"}}>Diagnostico operacional</div>
          </div>
        </div>
        {lastCheck && <div style={{fontSize:11,color:"#64748b"}}>Ultima verificacion: {lastCheck.toLocaleTimeString("es-UY")} (auto cada 10s)</div>}
      </div>

      {!status ? (
        <div style={{textAlign:"center",padding:"80px 0",color:"#64748b",fontSize:18}}>Verificando...</div>
      ) : (
        <div style={{padding:"20px 24px",maxWidth:860}}>
          <div style={{background:online?"#0d3320":"#3b0000",border:"2px solid "+(online?"#22c55e":"#ef4444"),borderRadius:10,padding:"18px 22px",marginBottom:20,display:"flex",alignItems:"center",gap:16}}>
            <div style={{fontSize:36,lineHeight:1}}>{online ? "OK" : "ERROR"}</div>
            <div>
              <div style={{fontSize:20,fontWeight:800,color:online?"#22c55e":"#ef4444"}}>{online ? "Sistema Operativo" : "Sistema con Errores"}</div>
              <div style={{fontSize:13,color:"#94a3b8",marginTop:3}}>{status.error || "Todos los servicios funcionando correctamente"}</div>
            </div>
          </div>

          <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:12,marginBottom:16}}>
            {[
              {label:"Servidor SQL", valor:status.servidor||"---"},
              {label:"Base de Datos", valor:status.base_datos||"---"},
              {label:"Respuesta DB", valor:status.db_respuesta_ms!=null?status.db_respuesta_ms+" ms":"---", color:status.db_respuesta_ms<50?"#22c55e":status.db_respuesta_ms<200?"#f59e0b":"#ef4444"},
              {label:"Uptime Servidor", valor:fmtUptime(status.uptime_segundos)},
              {label:"Turnos Hoy", valor:status.turnos_hoy!=null?status.turnos_hoy:"---", color:"#3b82f6"},
              {label:"Ultimo Reset", valor:fmtFecha(status.ultimo_reset)},
            ].map(({label,valor,color}) => (
              <div key={label} style={{background:"#1e293b",border:"1px solid #334155",borderRadius:8,padding:"14px 18px"}}>
                <div style={{fontSize:10,color:"#64748b",marginBottom:6,textTransform:"uppercase",letterSpacing:1}}>{label}</div>
                <div style={{fontSize:16,fontWeight:700,color:color||"#f1f5f9"}}>{String(valor)}</div>
              </div>
            ))}
          </div>

          {status.contadores && status.contadores.length > 0 && (
            <div style={{background:"#1e293b",border:"1px solid #334155",borderRadius:8,padding:"14px 18px"}}>
              <div style={{fontSize:10,color:"#64748b",marginBottom:10,textTransform:"uppercase",letterSpacing:1}}>Contadores del Dia</div>
              <div style={{display:"flex",gap:14}}>
                {status.contadores.map(c => (
                  <div key={c.tipo_cliente} style={{background:"#0f172a",borderRadius:6,padding:"10px 18px",textAlign:"center",minWidth:120}}>
                    <div style={{fontSize:11,color:"#94a3b8"}}>{c.tipo_cliente==='CON_CUENTA'?"Con Cuenta":"Sin Cuenta"}</div>
                    <div style={{fontSize:28,fontWeight:900,color:"#f59e0b"}}>{c.ultimo_numero}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};


const HistorialView = ({ navigateTo }) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const cargar = async () => {
    setLoading(true); setError(null);
    try {
      const r = await fetch(API_URL + "/api/historial/dia");
      const d = await r.json();
      if (d.success) setData(d); else setError("Error al cargar datos");
    } catch(e) { setError("Sin conexion"); }
    setLoading(false);
  };
  useEffect(() => { cargar(); }, []);
  const fH = (h) => String(h).padStart(2,"0") + ":00";
  const fT = (m) => isNaN(m)||m===0 ? "---" : m.toFixed(1)+" min";
  const fF = (f) => f ? new Date(f).toLocaleTimeString("es-UY",{hour:"2-digit",minute:"2-digit"}) : "---";
  return (
    <div style={{minHeight:"100vh",background:"#0f172a",color:"#f1f5f9",fontFamily:"Segoe UI,Arial,sans-serif",display:"flex",flexDirection:"column"}}>
      <div style={{background:"#1e293b",borderBottom:"3px solid #f59e0b",padding:"12px 24px",display:"flex",alignItems:"center",justifyContent:"space-between"}}>
        <div style={{display:"flex",alignItems:"center",gap:14}}>
          <img src="/logo.png" alt="Aluminios" style={{height:"46px",objectFit:"contain"}} />
          <div>
            <div style={{fontSize:17,fontWeight:700}}>Historial del Dia</div>
            <div style={{fontSize:11,color:"#94a3b8"}}>{new Date().toLocaleDateString("es-UY",{weekday:"long",year:"numeric",month:"long",day:"numeric"})}</div>
          </div>
        </div>
        <div style={{display:"flex",gap:10}}>
          <button onClick={cargar} style={{background:"#334155",color:"#f1f5f9",border:"none",borderRadius:6,padding:"8px 16px",cursor:"pointer",fontSize:13,fontWeight:600}}>Actualizar</button>
          <button onClick={() => navigateTo("/Vendedores")} style={{background:"#1e3a5f",color:"#fff",border:"none",borderRadius:6,padding:"8px 16px",cursor:"pointer",fontSize:13,fontWeight:600}}>Volver</button>
        </div>
      </div>
      {loading && <div style={{textAlign:"center",padding:"80px 0",color:"#64748b",fontSize:18}}>Cargando...</div>}
      {error && <div style={{textAlign:"center",padding:"80px 0",color:"#f87171",fontSize:16}}>{error}</div>}
      {data && !loading && (
        <div style={{padding:"20px 24px",overflow:"auto"}}>
          <div style={{display:'grid',gridTemplateColumns:'repeat(4,1fr)',gap:12,marginBottom:20}}>
            {[
              {label:'Turnos Totales',valor:data.totales.total||0,color:'#3b82f6'},
              {label:'Con Cuenta',valor:data.totales.con_cuenta||0,color:'#22c55e'},
              {label:'Sin Cuenta',valor:data.totales.sin_cuenta||0,color:'#f59e0b'},
              {label:'Hora Pico',valor:data.horaPico?fH(data.horaPico.hora_pico)+' h':'---',sub:data.horaPico?data.horaPico.cantidad+' turnos':'',color:'#e879f9'},
            ].map(({label,valor,sub,color}) => (
              <div key={label} style={{background:'#1e293b',borderLeft:'4px solid '+color,borderRadius:8,padding:'14px 18px'}}>
                <div style={{fontSize:11,color:'#94a3b8',marginBottom:5,textTransform:'uppercase',letterSpacing:1}}>{label}</div>
                <div style={{fontSize:30,fontWeight:900,color,lineHeight:1}}>{valor}</div>
                {sub && <div style={{fontSize:11,color:'#64748b',marginTop:4}}>{sub}</div>}
              </div>
            ))}
          </div>
          {data.vendedores.length === 0 ? (
            <div style={{textAlign:'center',padding:'60px 0',color:'#475569',fontSize:18}}>No hay turnos registrados hoy</div>
          ) : (
            <div style={{background:'#1e293b',borderRadius:10,overflow:'hidden',border:'1px solid #334155'}}>
              <table style={{width:'100%',borderCollapse:'collapse'}}>
                <thead>
                  <tr style={{background:'#0f172a'}}>
                    {[['Vendedor','left'],['Turnos','center'],['Prom. Espera','center'],['Primer Turno','center'],['Ultimo Turno','center']].map(([col,al]) => (
                      <th key={col} style={{padding:'11px 20px',textAlign:al,fontSize:11,fontWeight:700,color:'#64748b',textTransform:'uppercase',letterSpacing:1,borderBottom:'1px solid #334155'}}>{col}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.vendedores.map((v,i) => (
                    <tr key={i} style={{background:i%2===0?'#1e293b':'#172033',borderBottom:'1px solid #0f172a'}}>
                      <td style={{padding:'14px 20px',fontWeight:700,fontSize:16,color:'#f1f5f9'}}>{v.vendedor}</td>
                      <td style={{padding:'14px 20px',textAlign:'center'}}>
                        <span style={{fontSize:28,fontWeight:900,color:'#3b82f6'}}>{v.turnos_atendidos}</span>
                      </td>
                      <td style={{padding:'14px 20px',textAlign:'center',fontSize:15,color:'#94a3b8'}}>{fT(v.promedio_espera)}</td>
                      <td style={{padding:'14px 20px',textAlign:'center',fontSize:14,color:'#64748b'}}>{fF(v.primer_turno)}</td>
                      <td style={{padding:'14px 20px',textAlign:'center',fontSize:14,color:'#64748b'}}>{fF(v.ultimo_turno)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
function App() {
  const [currentPath, setCurrentPath] = useState(window.location.pathname);
  const [usuario, setUsuario] = useState('');
  const [password, setPassword] = useState('');
  const [loggedInVendor, setLoggedInVendor] = useState(() => {
    const saved = sessionStorage.getItem('vendedor_session');
    return saved ? JSON.parse(saved) : null;
  });
  const [loginError, setLoginError] = useState('');
  const [numeroActual, setNumeroActual] = useState(null);
  const [queueWithAccount, setQueueWithAccount] = useState([]);
  const [queueWithoutAccount, setQueueWithoutAccount] = useState([]);
  const [calledNumbers, setCalledNumbers] = useState([]);
  const [showTicket, setShowTicket] = useState(null);
  const [flashDisplay, setFlashDisplay] = useState(false);

  useEffect(() => {
    const handlePopState = () => setCurrentPath(window.location.pathname);
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const prevNumeroActual = useRef(null);
  useEffect(() => {
    const prev = prevNumeroActual.current;
    const curr = numeroActual;
    if (currentPath === '/Display' && curr && (!prev || prev.number !== curr.number)) {
      playCallSound();
      setFlashDisplay(true);
      setTimeout(() => setFlashDisplay(false), 1500);
    }
    prevNumeroActual.current = curr;
  }, [numeroActual]);

  const fetchEstado = async () => {
    try {
      const response = await fetch(`${API_URL}/api/queue/estado`);
      const data = await response.json();
      if (data.success) {
        if (data.numeroActual.numero) {
          setNumeroActual({ number: data.numeroActual.numero, type: data.numeroActual.tipo_cliente === 'CON_CUENTA' ? 'with' : 'without', vendor: data.numeroActual.vendedor });
        } else { setNumeroActual(null); }
        setQueueWithAccount(data.colaConCuenta.map(t => ({ number: t.numero, timestamp: new Date(t.fecha_creacion) })));
        setQueueWithoutAccount(data.colaSinCuenta.map(t => ({ number: t.numero, timestamp: new Date(t.fecha_creacion) })));
        setCalledNumbers(data.ultimosLlamados.map(t => ({ number: t.numero, type: t.tipo_cliente === 'CON_CUENTA' ? 'with' : 'without', vendor: t.vendedor_asignado })));
      }
    } catch (error) { console.error('Error obteniendo estado:', error); }
  };

  useEffect(() => {
    fetchEstado();
    const interval = setInterval(fetchEstado, REFRESH_INTERVAL);
    return () => clearInterval(interval);
  }, []);

  const navigateTo = (path) => { window.history.pushState({}, '', path); setCurrentPath(path); };

  const takeNumber = async (type) => {
    try {
      const response = await fetch(`${API_URL}/api/queue/sacar-turno`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tipo_cliente: type === 'with' ? 'CON_CUENTA' : 'SIN_CUENTA' }) });
      const data = await response.json();
      if (data.success) { setShowTicket({ number: data.turno.numero, type }); setTimeout(() => setShowTicket(null), 5000); fetchEstado(); }
    } catch (error) { console.error('Error sacando turno:', error); }
  };

  const callNext = async (type) => {
    try {
      const response = await fetch(`${API_URL}/api/queue/llamar-siguiente`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tipo_cliente: type === 'with' ? 'CON_CUENTA' : 'SIN_CUENTA', vendedor: loggedInVendor.nombre }) });
      const data = await response.json();
      if (data.success) { playCallSound(); fetchEstado(); }
      else { alert(data.message || 'No hay turnos en espera'); }
    } catch (error) { console.error('Error llamando turno:', error); }
  };

  const repeatCurrent = () => playCallSound();

  const skipCurrent = async () => {
    try {
      const response = await fetch(`${API_URL}/api/queue/posponer`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ vendedor: loggedInVendor.nombre }) });
      const data = await response.json();
      if (data.success) { fetchEstado(); } else { alert(data.message || 'Error al posponer'); }
    } catch (error) { console.error('Error posponiendo turno:', error); }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    if (!usuario.trim() || !password.trim()) { setLoginError('Usuario y contraseña son requeridos'); return; }
    try {
      const response = await fetch(`${API_URL}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ usuario: usuario.trim(), password: password.trim() }) });
      const data = await response.json();
      if (data.success) {
        // Guardar token y datos del usuario en sessionStorage
        sessionStorage.setItem('vendedor_session', JSON.stringify(data.vendedor));
        sessionStorage.setItem('auth_token', data.token);
        setLoggedInVendor(data.vendedor);
        // Redirigir según rol
        if (data.vendedor.rol === 'admin') {
          navigateTo('/Admin');
        } else {
          navigateTo('/Vendedores');
        }
      } else {
        setLoginError(data.message || 'Error en el login');
      }
    } catch (error) { console.error('Error en login:', error); setLoginError('Error de conexión con el servidor'); }
  };

  const handleLogout = () => {
    setLoggedInVendor(null);
    setUsuario('');
    setPassword('');
    sessionStorage.removeItem('vendedor_session');
    sessionStorage.removeItem('auth_token');
    navigateTo('/');
  };

  const sellerProps = { loggedInVendor, handleLogout, numeroActual, queueWithAccount, queueWithoutAccount, callNext, repeatCurrent, skipCurrent, calledNumbers };

  const renderView = () => {
    if (currentPath === '/Admin') {
      // Solo admins pueden acceder a /Admin
      if (!loggedInVendor) {
        return <LoginView usuario={usuario} password={password} setUsuario={setUsuario} setPassword={setPassword} handleLogin={handleLogin} loginError={loginError} />;
      }
      if (loggedInVendor.rol !== 'admin') {
        return (
          <div className="view-container view-login">
            <div className="card card-login" style={{ maxWidth: '28rem', textAlign: 'center' }}>
              <Header />
              <div style={{ padding: '2rem 1rem' }}>
                <svg style={{ width: 56, height: 56, color: '#ef4444', margin: '0 auto 1rem' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
                </svg>
                <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#1e293b', marginBottom: '0.5rem' }}>Acceso denegado</h2>
                <p style={{ color: '#64748b', marginBottom: '1.5rem' }}>No tenés permisos de administrador.</p>
                <button onClick={() => navigateTo('/Vendedores')} className="btn btn-primary btn-large">Volver al panel</button>
                <button onClick={handleLogout} className="btn btn-secondary btn-large" style={{ marginTop: '0.75rem' }}>Cerrar sesión</button>
              </div>
            </div>
          </div>
        );
      }
      return <AdminView loggedInVendor={loggedInVendor} handleLogout={handleLogout} navigateTo={navigateTo} />;
    }
    if (currentPath === '/Clientes') return <ClientView takeNumber={takeNumber} showTicket={showTicket} />;
    if (currentPath === '/Mostrador') return <MostradorView />;
    if (currentPath === '/Status') return <StatusView />;
    if (currentPath === '/Historial') return <HistorialView navigateTo={navigateTo} />;
    if (currentPath === '/Display') return <DisplayView numeroActual={numeroActual} queueWithAccount={queueWithAccount} queueWithoutAccount={queueWithoutAccount} calledNumbers={calledNumbers} flashDisplay={flashDisplay} />;
    if (currentPath === '/Vendedores') {
      if (!loggedInVendor) return <LoginView usuario={usuario} password={password} setUsuario={setUsuario} setPassword={setPassword} handleLogin={handleLogin} loginError={loginError} />;
      // Si un admin llega a /Vendedores, redirigir a /Admin
      if (loggedInVendor.rol === 'admin') { navigateTo('/Admin'); return null; }
      return <SellerView {...sellerProps} />;
    }
    if (loggedInVendor) {
      if (loggedInVendor.rol === 'admin') { navigateTo('/Admin'); return null; }
      navigateTo('/Vendedores'); return <SellerView {...sellerProps} />;
    }
    return <LoginView usuario={usuario} password={password} setUsuario={setUsuario} setPassword={setPassword} handleLogin={handleLogin} loginError={loginError} />;
  };

  return <div className="App">{renderView()}</div>;
}

export default App;