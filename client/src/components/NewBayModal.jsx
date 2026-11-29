import React, { useState, useEffect } from 'react';

export default function NewBayModal({ isOpen, onClose, onSubmit }) {
  const [registration, setRegistration] = useState('');
  const [vehicle, setVehicle] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setRegistration('');
      setVehicle('');
      setCustomerName('');
      setCustomerPhone('');
      setSubmitting(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!registration.trim() || !vehicle.trim()) return;
    setSubmitting(true);
    try {
      await onSubmit({
        registration: registration.trim().toUpperCase(),
        vehicle: vehicle.trim(),
        customerName: customerName.trim() || 'Walk-in Customer',
        customerPhone: customerPhone.trim(),
      });
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const inputStyle = {
    width: '100%',
    padding: '12px 16px',
    border: '1.5px solid #e4e4d0',
    borderRadius: 12,
    fontSize: 15,
    fontFamily: 'inherit',
    background: '#f6f6e0',
    color: '#1a1a1a',
    outline: 'none',
  };

  const labelStyle = {
    fontSize: 13,
    fontWeight: 700,
    color: '#4a4a43',
    marginBottom: 6,
    display: 'block',
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-card"
        onClick={(e) => e.stopPropagation()}
        style={{
          background: '#ffffff',
          border: '1.5px solid #1a1a1a',
          borderRadius: 24,
          padding: 32,
          width: 'min(480px, 92vw)',
          maxHeight: '90vh',
          overflowY: 'auto',
          boxShadow: '0 24px 60px rgba(18, 18, 17, 0.25)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <h2 style={{ fontSize: 24, fontWeight: 800, color: '#1a1a1a' }}>
            Add New <em style={{ fontFamily: 'var(--serif-it)', fontStyle: 'italic', fontWeight: 400 }}>Bike Bay</em>
          </h2>
          <button
            onClick={onClose}
            style={{
              background: '#f6f6e0',
              border: '1px solid #e4e4d0',
              borderRadius: '50%',
              width: 32,
              height: 32,
              cursor: 'pointer',
              fontSize: 16,
              fontWeight: 700,
              color: '#1a1a1a',
            }}
          >
            ×
          </button>
        </div>

        <p style={{ fontSize: 13, color: '#8c8c80', marginBottom: 20 }}>
          Open a new service bay card — voice commands will automatically route to its registration digits or model name.
        </p>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <label style={labelStyle}>Registration Number *</label>
            <input
              type="text"
              required
              autoFocus
              value={registration}
              onChange={(e) => setRegistration(e.target.value)}
              placeholder="e.g. MP-04-CD-8890"
              style={inputStyle}
            />
          </div>

          <div>
            <label style={labelStyle}>Vehicle Model *</label>
            <input
              type="text"
              required
              value={vehicle}
              onChange={(e) => setVehicle(e.target.value)}
              placeholder="e.g. Bajaj Pulsar 150"
              style={inputStyle}
            />
          </div>

          <div>
            <label style={labelStyle}>Customer Name</label>
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="e.g. Suresh Verma"
              style={inputStyle}
            />
          </div>

          <div>
            <label style={labelStyle}>Customer Phone (for WhatsApp Bill)</label>
            <input
              type="tel"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder="e.g. 9876543210"
              style={inputStyle}
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            style={{
              background: '#0041ca',
              color: '#ffffff',
              border: 'none',
              borderRadius: 999,
              padding: '13px 28px',
              fontSize: 15,
              fontWeight: 700,
              cursor: submitting ? 'not-allowed' : 'pointer',
              width: '100%',
              marginTop: 6,
              fontFamily: 'inherit',
            }}
          >
            {submitting ? 'Creating Bay...' : 'Create Service Bay →'}
          </button>

          <button
            type="button"
            onClick={onClose}
            style={{
              background: 'transparent',
              border: 'none',
              color: '#8c8c80',
              fontSize: 14,
              fontWeight: 600,
              cursor: 'pointer',
              padding: '4px 0',
              fontFamily: 'inherit',
            }}
          >
            Cancel
          </button>
        </form>
      </div>
    </div>
  );
}
