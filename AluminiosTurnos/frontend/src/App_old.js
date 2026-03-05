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
        <h2 className="login-title">Acceso Vendedor</h2>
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

const DisplayView = ({ numeroActual, queueWithAccount, queueWithoutAccount, calledNumbers, flashDisplay }) => (
  <div className="view-container view-display">
    <div className="display-content">
      <Header variant="dark" />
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

const AdminView = ({ navigateTo }) => {
  const [adminAuth, setAdminAuth] = useState(false);
  const [adminPass, setAdminPass] = useState('');
  const [adminPassError, setAdminPassError] = useState('');
  const [form, setForm] = useState({ nombre: '', usuario: '', password: '', email: '', rol: 'vendedor' });
  const [adminError, setAdminError] = useState('');
  const [adminSuccess, setAdminSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  const handleAdminLogin = (e) => {
    e.preventDefault();
    if (adminPass === 'S1st3m4s') { setAdminAuth(true); setAdminPassError(''); }
    else { setAdminPassError('Contraseña incorrecta'); }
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
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form)
      });
      const data = await response.json();
      if (data.success) {
        setAdminSuccess(`✔ Vendedor "${form.usuario}" creado exitosamente`);
        setForm({ nombre: '', usuario: '', password: '', email: '', rol: 'vendedor' });
      } else { setAdminError(data.message || 'Error al crear el vendedor'); }
    } catch (err) { setAdminError('Error de conexión con el servidor'); }
    finally { setLoading(false); }
  };

  if (!adminAuth) {
    return (
      <div className="view-container view-login">
        <div className="card card-login" style={{ maxWidth: '28rem' }}>
          <Header />
          <div className="login-box">
            <svg className="icon-large" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
            <h2 className="login-title">Área Restringida</h2>
            <p className="login-subtitle">Ingrese la contraseña de administrador</p>
          </div>
          <div>
            <input type="password" value={adminPass} onChange={(e) => { setAdminPass(e.target.value); setAdminPassError(''); }} onKeyPress={(e) => e.key === 'Enter' && handleAdminLogin(e)} placeholder="Contraseña" className="input-text" autoFocus />
            {adminPassError && <div className="error-message">{adminPassError}</div>}
            <button onClick={handleAdminLogin} className="btn btn-primary btn-large">Ingresar</button>
            <button onClick={() => navigateTo('/')} className="btn btn-secondary btn-large" style={{ marginTop: '0.75rem' }}>Volver</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="view-container view-login">
      <div className="card card-login" style={{ maxWidth: '32rem' }}>
        <Header />
        <div className="login-box">
          <svg className="icon-large" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
          </svg>
          <h2 className="login-title">Alta de Vendedor</h2>
          <p className="login-subtitle">Registrar nuevo usuario</p>
        </div>
        <div>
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
          <button onClick={handleCrear} disabled={loading} className="btn btn-primary btn-large">{loading ? 'Creando...' : 'Crear Vendedor'}</button>
          <button onClick={() => navigateTo('/')} className="btn btn-secondary btn-large" style={{ marginTop: '0.75rem' }}>Volver</button>
        </div>
      </div>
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
      if (data.success) { setLoggedInVendor(data.vendedor); sessionStorage.setItem('vendedor_session', JSON.stringify(data.vendedor)); navigateTo('/Vendedores'); }
      else { setLoginError(data.message || 'Error en el login'); }
    } catch (error) { console.error('Error en login:', error); setLoginError('Error de conexión con el servidor'); }
  };

  const handleLogout = () => { setLoggedInVendor(null); setUsuario(''); setPassword(''); sessionStorage.removeItem('vendedor_session'); navigateTo('/'); };

  const sellerProps = { loggedInVendor, handleLogout, numeroActual, queueWithAccount, queueWithoutAccount, callNext, repeatCurrent, skipCurrent, calledNumbers };

  const renderView = () => {
    if (currentPath === '/Admin') return <AdminView navigateTo={navigateTo} />;
    if (currentPath === '/Clientes') return <ClientView takeNumber={takeNumber} showTicket={showTicket} />;
    if (currentPath === '/Display') return <DisplayView numeroActual={numeroActual} queueWithAccount={queueWithAccount} queueWithoutAccount={queueWithoutAccount} calledNumbers={calledNumbers} flashDisplay={flashDisplay} />;
    if (currentPath === '/Vendedores') {
      if (!loggedInVendor) return <LoginView usuario={usuario} password={password} setUsuario={setUsuario} setPassword={setPassword} handleLogin={handleLogin} loginError={loginError} />;
      return <SellerView {...sellerProps} />;
    }
    if (loggedInVendor) { navigateTo('/Vendedores'); return <SellerView {...sellerProps} />; }
    return <LoginView usuario={usuario} password={password} setUsuario={setUsuario} setPassword={setPassword} handleLogin={handleLogin} loginError={loginError} />;
  };

  return <div className="App">{renderView()}</div>;
}

export default App;