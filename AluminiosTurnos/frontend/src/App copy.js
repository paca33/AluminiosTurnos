import React, { useState, useEffect } from 'react';
import './App.css';

// ============================================
// CONFIGURACIÓN DE LA API
// ============================================
const API_URL = 'http://10.25.1.150:3001';
const REFRESH_INTERVAL = 2000; // Actualizar cada 2 segundos

function App() {
  const [currentPath, setCurrentPath] = useState(window.location.pathname);
  
  const [usuario, setUsuario] = useState('');
  const [password, setPassword] = useState('');
  const [loggedInVendor, setLoggedInVendor] = useState(() => {
    // Recuperar sesión al cargar
    const saved = sessionStorage.getItem('vendedor_session');
    return saved ? JSON.parse(saved) : null;
  });
  const [loginError, setLoginError] = useState('');
  
  // Estado del sistema (se obtiene de la base de datos)
  const [numeroActual, setNumeroActual] = useState(null);
  const [queueWithAccount, setQueueWithAccount] = useState([]);
  const [queueWithoutAccount, setQueueWithoutAccount] = useState([]);
  const [calledNumbers, setCalledNumbers] = useState([]);
  const [showTicket, setShowTicket] = useState(null);
  
  // Detectar cambios en la URL
  useEffect(() => {
    const handlePopState = () => {
      setCurrentPath(window.location.pathname);
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Actualizar estado desde la base de datos
  const fetchEstado = async () => {
    try {
      const response = await fetch(`${API_URL}/api/queue/estado`);
      const data = await response.json();

      if (data.success) {
        // Actualizar número actual
        if (data.numeroActual.numero) {
          setNumeroActual({
            number: data.numeroActual.numero,
            type: data.numeroActual.tipo_cliente === 'CON_CUENTA' ? 'with' : 'without',
            vendor: data.numeroActual.vendedor
          });
        } else {
          setNumeroActual(null);
        }

        // Actualizar colas
        setQueueWithAccount(data.colaConCuenta.map(t => ({
          number: t.numero,
          timestamp: new Date(t.fecha_creacion)
        })));
        
        setQueueWithoutAccount(data.colaSinCuenta.map(t => ({
          number: t.numero,
          timestamp: new Date(t.fecha_creacion)
        })));

        // Actualizar últimos llamados
        setCalledNumbers(data.ultimosLlamados.map(t => ({
          number: t.numero,
          type: t.tipo_cliente === 'CON_CUENTA' ? 'with' : 'without',
          vendor: t.vendedor_asignado
        })));
      }
    } catch (error) {
      console.error('Error obteniendo estado:', error);
    }
  };

  // Auto-actualizar cada X segundos
  useEffect(() => {
    fetchEstado(); // Cargar inicial
    
    const interval = setInterval(() => {
      fetchEstado();
    }, REFRESH_INTERVAL);

    return () => clearInterval(interval);
  }, []);

  const navigateTo = (path) => {
    window.history.pushState({}, '', path);
    setCurrentPath(path);
  };

  const takeNumber = async (type) => {
    try {
      const tipo_cliente = type === 'with' ? 'CON_CUENTA' : 'SIN_CUENTA';
      
      const response = await fetch(`${API_URL}/api/queue/sacar-turno`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ tipo_cliente })
      });

      const data = await response.json();

      if (data.success) {
        // Mostrar ticket
        setShowTicket({
          number: data.turno.numero,
          type: type
        });
        
        setTimeout(() => setShowTicket(null), 5000);
        
        // Actualizar estado inmediatamente
        fetchEstado();
      }
    } catch (error) {
      console.error('Error sacando turno:', error);
    }
  };

  const callNext = async (type) => {
    try {
      const tipo_cliente = type === 'with' ? 'CON_CUENTA' : 'SIN_CUENTA';
      
      const response = await fetch(`${API_URL}/api/queue/llamar-siguiente`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          tipo_cliente,
          vendedor: loggedInVendor.nombre
        })
      });

      const data = await response.json();

      if (data.success) {
        // Actualizar estado inmediatamente
        fetchEstado();
      } else {
        alert(data.message || 'No hay turnos en espera');
      }
    } catch (error) {
      console.error('Error llamando turno:', error);
    }
  };

  const repeatCurrent = () => {
    // El número actual ya está en pantalla, solo hacer un efecto visual
    console.log('Repitiendo llamado del número actual');
  };

  const skipCurrent = async () => {
    try {
      const response = await fetch(`${API_URL}/api/queue/posponer`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          vendedor: loggedInVendor.nombre
        })
      });

      const data = await response.json();

      if (data.success) {
        // Actualizar estado inmediatamente
        fetchEstado();
      } else {
        alert(data.message || 'Error al posponer');
      }
    } catch (error) {
      console.error('Error posponiendo turno:', error);
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    
    if (!usuario.trim() || !password.trim()) {
      setLoginError('Usuario y contraseña son requeridos');
      return;
    }

    try {
      const response = await fetch(`${API_URL}/api/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          usuario: usuario.trim(),
          password: password.trim()
        })
      });

      const data = await response.json();

      if (data.success) {
        setLoggedInVendor(data.vendedor);
        // Guardar sesión
        sessionStorage.setItem('vendedor_session', JSON.stringify(data.vendedor));
        navigateTo('/Vendedores');
      } else {
        setLoginError(data.message || 'Error en el login');
      }
    } catch (error) {
      console.error('Error en login:', error);
      setLoginError('Error de conexión con el servidor');
    }
  };

  const handleLogout = () => {
    setLoggedInVendor(null);
    setUsuario('');
    setPassword('');
    // Limpiar sesión
    sessionStorage.removeItem('vendedor_session');
    navigateTo('/');
  };

  const Header = ({ variant = 'light' }) => (
    <div className={`header ${variant === 'dark' ? 'header-dark' : ''}`}>
      <div className="header-content">
        <div className="logo-box">
          <span className="logo-letter">A</span>
        </div>
        <div>
          <h1 className="company-name">ALUMINIOS</h1>
          <p className="company-subtitle">del Uruguay</p>
        </div>
      </div>
      <p className="company-year">Desde 1957</p>
    </div>
  );

  const LoginView = () => (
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
          <input
            type="text"
            value={usuario}
            onChange={(e) => setUsuario(e.target.value)}
            placeholder="Usuario"
            className="input-text"
            autoFocus
          />
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && handleLogin(e)}
            placeholder="Contraseña"
            className="input-text"
          />
          
          {loginError && (
            <div className="error-message">{loginError}</div>
          )}
          
          <button onClick={handleLogin} className="btn btn-primary btn-large">
            Ingresar
          </button>
        </div>
      </div>
    </div>
  );

  const ClientView = () => (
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
            <p className="ticket-number">
              {showTicket.type === 'with' ? 'C' : 'S'}-{showTicket.number}
            </p>
            <p className="ticket-type">
              {showTicket.type === 'with' ? 'Con Cuenta' : 'Sin Cuenta'}
            </p>
            <p className="ticket-footer">Por favor espere a ser llamado</p>
          </div>
        )}
      </div>
    </div>
  );

  const SellerView = () => (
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
            <button onClick={handleLogout} className="btn btn-secondary btn-small">
              <svg className="icon-sm" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
              Salir
            </button>
            <div className="header-logo-small">
              <div className="logo-box-small">
                <span className="logo-letter-small">A</span>
              </div>
              <div>
                <p className="company-name-small">ALUMINIOS</p>
                <p className="company-subtitle-small">del Uruguay</p>
              </div>
            </div>
          </div>
        </div>

        <div className="current-number-box">
          <p className="current-label">Número Actual:</p>
          <div className="current-display">
            <p className="current-number">
              {numeroActual ? `${numeroActual.type === 'with' ? 'C' : 'S'}-${numeroActual.number}` : '--'}
            </p>
            {numeroActual && (
              <div className="current-type">
                <p className="current-type-text">
                  {numeroActual.type === 'with' ? 'Con Cuenta' : 'Sin Cuenta'}
                </p>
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
            <button
              onClick={() => callNext('with')}
              disabled={queueWithAccount.length === 0}
              className="btn btn-call btn-call-with"
            >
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
            <button
              onClick={() => callNext('without')}
              disabled={queueWithoutAccount.length === 0}
              className="btn btn-call btn-call-without"
            >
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
                {queueWithAccount.map((item, idx) => (
                  <div key={idx} className="queue-number queue-number-with">
                    C-{item.number}
                  </div>
                ))}
              </div>
            ) : (
              <p className="queue-empty">Sin clientes</p>
            )}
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
                {queueWithoutAccount.map((item, idx) => (
                  <div key={idx} className="queue-number queue-number-without">
                    S-{item.number}
                  </div>
                ))}
              </div>
            ) : (
              <p className="queue-empty">Sin clientes</p>
            )}
          </div>
        </div>

        {calledNumbers.length > 0 && (
          <div className="called-history">
            <h2 className="called-title">Últimos Llamados</h2>
            <div className="called-list">
              {calledNumbers.map((item, idx) => (
                <div key={idx} className={`called-item ${item.type === 'with' ? 'called-with' : 'called-without'}`}>
                  <span className="called-number">
                    {item.type === 'with' ? 'C' : 'S'}-{item.number}
                  </span>
                  <span className="called-vendor">por {item.vendor}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );

  const DisplayView = () => (
    <div className="view-container view-display">
      <div className="display-content">
        <Header variant="dark" />
        
        <h2 className="display-title">Número Actual</h2>
        
        <div className="display-main">
          <p className={`display-number ${numeroActual && numeroActual.type === 'with' ? 'display-number-with' : numeroActual && numeroActual.type === 'without' ? 'display-number-without' : ''}`}>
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
                {queueWithAccount.slice(0, 5).map((item, idx) => (
                  <div key={idx} className="display-queue-number display-queue-number-with">
                    C-{item.number}
                  </div>
                ))}
              </div>
            ) : (
              <p className="display-queue-empty">Sin clientes en espera</p>
            )}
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
                {queueWithoutAccount.slice(0, 5).map((item, idx) => (
                  <div key={idx} className="display-queue-number display-queue-number-without">
                    S-{item.number}
                  </div>
                ))}
              </div>
            ) : (
              <p className="display-queue-empty">Sin clientes en espera</p>
            )}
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

  const renderView = () => {
    if (currentPath === '/Clientes') {
      return <ClientView />;
    }
    
    if (currentPath === '/Display') {
      return <DisplayView />;
    }
    
    if (currentPath === '/Vendedores') {
      if (!loggedInVendor) {
        return <LoginView />;
      }
      return <SellerView />;
    }
    
    if (loggedInVendor) {
      navigateTo('/Vendedores');
      return <SellerView />;
    }
    
    return <LoginView />;
  };

  return (
    <div className="App">
      {renderView()}
    </div>
  );
}

export default App;