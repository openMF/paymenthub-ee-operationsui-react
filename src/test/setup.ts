import '@testing-library/jest-dom'

// The deployment's tenants (PHEE-556), as Gazelle configures them in env-config.js
window.__RUNTIME_CONFIG__ = { ...window.__RUNTIME_CONFIG__, VITE_TENANTS: 'greenbank,bluebank,redbank' }
