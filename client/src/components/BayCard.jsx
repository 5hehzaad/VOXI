import React, { useState } from 'react';

const STATUS_COLORS = {
  Inspecting: '#ffbcf2',
  'In Progress': '#ffa946',
  'Ready for Delivery': '#6bd49f',
};

const STATUSES = ['Inspecting', 'In Progress', 'Ready for Delivery'];

export default function BayCard({
  bay,
  bayIndex,
  dictionary = [],
  isActive,
  isHighlighted,
  onSelect,
  onUpdate,
  onDelete,
  onWhatsAppBill,
  onSpeakTotal,
}) {
  const [editingLabour, setEditingLabour] = useState(false);
  const [labourInput, setLabourInput] = useState('');
  const [editingDetails, setEditingDetails] = useState(false);
  const [detailDraft, setDetailDraft] = useState({
    registration: '',
    vehicle: '',
    customerName: '',
    reportedProblem: '',
  });

  const statusColor = STATUS_COLORS[bay.status] || '#e4e4d0';
  const items = bay.items || [];
  const labourCharge = bay.labourCharge || 0;
  const grandTotal =
    items.reduce((sum, item) => sum + (item.mrp || 0) * (item.qty || 1), 0) + labourCharge;

  const bayNumber = String((bayIndex ?? 0) + 1).padStart(2, '0');
  const registration = bay.registration || bay.regNumber || 'N/A';
  const vehicle = bay.vehicle || bay.vehicleName || 'Two-Wheeler';
  const vehicleType = bay.vehicleType === '4W' ? '4W' : '2W';

  const commitLabourEdit = () => {
    const parsed = Math.max(0, parseInt(labourInput, 10) || 0);
    setEditingLabour(false);
    if (parsed !== labourCharge) {
      onUpdate(bay.id, { labourCharge: parsed });
    }
  };

  const openDetailsEdit = (e) => {
    e.stopPropagation();
    if (!editingDetails) {
      setDetailDraft({
        registration,
        vehicle,
        customerName: bay.customerName || '',
        reportedProblem: bay.reportedProblem || '',
      });
    }
    setEditingDetails(!editingDetails);
  };

  const saveDetailsEdit = async (e) => {
    e.stopPropagation();
    await onUpdate(bay.id, {
      registration: detailDraft.registration.trim().toUpperCase(),
      vehicle: detailDraft.vehicle.trim(),
      customerName: detailDraft.customerName.trim(),
      reportedProblem: detailDraft.reportedProblem.trim(),
    });
    setEditingDetails(false);
  };

  return (
    <div
      onClick={() => onSelect(bay.id)}
      className={`voxi-card ${isHighlighted ? 'bay-pulse' : ''}`}
      style={{
        background: '#ffffff',
        border: isActive ? '1.5px solid #1a1a1a' : '1.5px solid #e4e4d0',
        borderRadius: 20,
        padding: 22,
        cursor: 'pointer',
        transform: isActive ? 'translateY(-2px)' : 'none',
        boxShadow: isActive ? '0 10px 26px rgba(18,18,17,0.08)' : 'none',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
      }}
    >
      <div>
        {/* Top row: Bay badge + Paid pill + Status + Edit + Delete */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            marginBottom: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <span
              style={{
                fontSize: 11,
                fontWeight: 800,
                letterSpacing: '0.1em',
                textTransform: 'uppercase',
                color: '#8c8c80',
              }}
            >
              BAY {bayNumber}
            </span>
            {isActive && (
              <span
                style={{
                  background: '#121211',
                  color: '#ffffeb',
                  fontSize: 10,
                  fontWeight: 700,
                  padding: '2px 8px',
                  borderRadius: 999,
                }}
              >
                SELECTED
              </span>
            )}
            {bay.paid && (
              <span
                style={{
                  background: '#34d399',
                  color: '#1a1a1a',
                  fontSize: 10,
                  fontWeight: 800,
                  padding: '2px 8px',
                  borderRadius: 999,
                }}
              >
                ✓ PAID · {bay.paymentMethod || 'UPI'}
              </span>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <select
              value={bay.status || 'Inspecting'}
              onChange={(e) => {
                e.stopPropagation();
                onUpdate(bay.id, { status: e.target.value });
              }}
              onClick={(e) => e.stopPropagation()}
              style={{
                background: statusColor,
                color: '#1a1a1a',
                borderRadius: 999,
                padding: '4px 24px 4px 12px',
                fontSize: 12,
                fontWeight: 700,
                border: 'none',
                cursor: 'pointer',
                fontFamily: 'inherit',
                appearance: 'none',
                WebkitAppearance: 'none',
                backgroundImage:
                  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6'%3E%3Cpath d='M0 0l5 6 5-6z' fill='%231a1a1a'/%3E%3C/svg%3E\")",
                backgroundRepeat: 'no-repeat',
                backgroundPosition: 'right 9px center',
              }}
            >
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <button
              title="Edit Details"
              onClick={openDetailsEdit}
              style={{
                background: editingDetails ? '#121211' : '#f6f6e0',
                border: '1px solid #e4e4d0',
                borderRadius: 999,
                padding: '3px 8px',
                color: editingDetails ? '#ffffeb' : '#4a4a43',
                cursor: 'pointer',
                fontSize: 11,
                fontWeight: 700,
                fontFamily: 'inherit',
              }}
            >
              ✏️ Edit
            </button>

            <button
              title="Remove Bay"
              onClick={(e) => {
                e.stopPropagation();
                onDelete(bay.id);
              }}
              style={{
                background: '#f6f6e0',
                border: '1px solid #e4e4d0',
                borderRadius: '50%',
                width: 24,
                height: 24,
                color: '#8c8c80',
                cursor: 'pointer',
                fontSize: 14,
                fontWeight: 700,
                lineHeight: 1,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              ×
            </button>
          </div>
        </div>

        {/* Inline Edit Form or Read View */}
        {editingDetails ? (
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: '#f6f6e0',
              border: '1px solid #e4e4d0',
              borderRadius: 14,
              padding: 12,
              marginBottom: 14,
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <input
              type="text"
              value={detailDraft.registration}
              onChange={(e) => setDetailDraft({ ...detailDraft, registration: e.target.value })}
              placeholder="Registration (e.g. MP-04-CJ-8821)"
              style={{
                padding: '7px 10px',
                borderRadius: 8,
                border: '1px solid #e4e4d0',
                fontFamily: 'monospace',
                fontWeight: 700,
                fontSize: 13,
              }}
            />
            <input
              type="text"
              value={detailDraft.vehicle}
              onChange={(e) => setDetailDraft({ ...detailDraft, vehicle: e.target.value })}
              placeholder="Vehicle model"
              style={{
                padding: '7px 10px',
                borderRadius: 8,
                border: '1px solid #e4e4d0',
                fontWeight: 700,
                fontSize: 13,
                fontFamily: 'inherit',
              }}
            />
            <input
              type="text"
              value={detailDraft.customerName}
              onChange={(e) => setDetailDraft({ ...detailDraft, customerName: e.target.value })}
              placeholder="Customer name"
              style={{
                padding: '7px 10px',
                borderRadius: 8,
                border: '1px solid #e4e4d0',
                fontSize: 13,
                fontFamily: 'inherit',
              }}
            />
            <textarea
              rows={2}
              value={detailDraft.reportedProblem}
              onChange={(e) => setDetailDraft({ ...detailDraft, reportedProblem: e.target.value })}
              placeholder="Reported problem / complaint..."
              style={{
                padding: '7px 10px',
                borderRadius: 8,
                border: '1px solid #e4e4d0',
                fontSize: 12.5,
                fontFamily: 'inherit',
              }}
            />
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                onClick={saveDetailsEdit}
                style={{
                  flex: 1,
                  background: '#034f46',
                  color: '#ffffeb',
                  border: 'none',
                  borderRadius: 8,
                  padding: '7px 12px',
                  fontWeight: 700,
                  fontSize: 12,
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                }}
              >
                Save Changes
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setEditingDetails(false);
                }}
                style={{
                  background: '#ffffff',
                  color: '#4a4a43',
                  border: '1px solid #e4e4d0',
                  borderRadius: 8,
                  padding: '7px 12px',
                  fontWeight: 600,
                  fontSize: 12,
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Registration plate + RTO */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
              <div
                style={{
                  display: 'inline-block',
                  background: '#121211',
                  color: '#ffffeb',
                  padding: '5px 12px',
                  borderRadius: 8,
                  fontWeight: 700,
                  fontSize: 13,
                  letterSpacing: '0.06em',
                  fontFamily: 'monospace',
                }}
              >
                {registration}
              </div>
              {bay.rtoLocation && (
                <span style={{ fontSize: 11, fontWeight: 600, color: '#8c8c80' }}>
                  📍 {bay.rtoLocation}
                </span>
              )}
            </div>

            {/* Vehicle & 2W/4W Badge */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 2 }}>
              <div style={{ fontSize: 18, fontWeight: 800, color: '#1a1a1a' }}>{vehicle}</div>
              <span
                style={{
                  background: vehicleType === '4W' ? '#f0d7ff' : '#f6f6e0',
                  color: '#1a1a1a',
                  border: '1px solid #e4e4d0',
                  fontSize: 11,
                  fontWeight: 700,
                  padding: '2px 8px',
                  borderRadius: 999,
                }}
              >
                {vehicleType === '4W' ? '🚗 4W' : '🏍️ 2W'}
              </span>
            </div>

            {/* Customer */}
            <div style={{ fontSize: 13, color: '#8c8c80', marginBottom: 10 }}>
              {bay.customerName || 'Walk-in Customer'}
              {bay.customerPhone ? ` · ${bay.customerPhone}` : ''}
            </div>

            {/* Reported Problem Strip */}
            {bay.reportedProblem && (
              <div
                style={{
                  background: '#fff7e6',
                  border: '1px solid #ffa946',
                  borderRadius: 10,
                  padding: '7px 10px',
                  fontSize: 12,
                  color: '#1a1a1a',
                  marginBottom: 12,
                }}
              >
                <strong>🔧 Reported Problem:</strong> {bay.reportedProblem}
              </div>
            )}
          </>
        )}

        {/* Itemized Spare Parts */}
        <div
          style={{
            borderTop: '1px solid #e4e4d0',
            paddingTop: 10,
            marginBottom: 10,
            minHeight: 48,
          }}
        >
          {items.length === 0 ? (
            <div style={{ fontSize: 12.5, color: '#8c8c80', fontStyle: 'italic', padding: '8px 0' }}>
              No parts logged yet — speak, click a chip, or quick-add below.
            </div>
          ) : (
            items.map((item, i) => (
              <div
                key={i}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  padding: '7px 0',
                  borderBottom: i < items.length - 1 ? '1px solid #f6f6e0' : 'none',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', flex: 1, minWidth: 0 }}>
                  <span style={{ fontWeight: 600, fontSize: 13.5, color: '#1a1a1a' }}>
                    {item.oemName}
                  </span>
                  {item.slangUsed && (
                    <span
                      style={{
                        background: '#f0d7ff',
                        color: '#1a1a1a',
                        fontSize: 11,
                        borderRadius: 999,
                        padding: '2px 8px',
                        fontWeight: 600,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      via "{item.slangUsed}"
                    </span>
                  )}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                  <span style={{ fontSize: 13, fontWeight: 700, color: '#4a4a43' }}>
                    ₹{item.mrp} × {item.qty || 1}
                  </span>
                  <button
                    title="Remove item"
                    onClick={(e) => {
                      e.stopPropagation();
                      onUpdate(bay.id, { removeItemIndex: i });
                    }}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      color: '#8c8c80',
                      cursor: 'pointer',
                      fontSize: 15,
                      fontWeight: 700,
                      padding: '0 4px',
                    }}
                  >
                    ×
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Quick Add Part Picker */}
        {dictionary.length > 0 && (
          <div style={{ marginBottom: 12 }} onClick={(e) => e.stopPropagation()}>
            <select
              value=""
              onChange={(e) => {
                if (!e.target.value) return;
                onUpdate(bay.id, { addItem: { sku: e.target.value, qty: 1 } });
              }}
              style={{
                width: '100%',
                padding: '7px 12px',
                borderRadius: 10,
                border: '1px dashed #c9c9b8',
                background: '#ffffeb',
                color: '#4a4a43',
                fontSize: 12,
                fontWeight: 600,
                fontFamily: 'inherit',
                cursor: 'pointer',
              }}
            >
              <option value="">+ Quick Add Part / Service...</option>
              {dictionary.map((d) => (
                <option key={d.sku} value={d.sku}>
                  {d.slang?.[0]} → {d.oemName} (₹{d.mrp})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div>
        {/* Labour Controls */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '10px 0',
            borderTop: '1px solid #e4e4d0',
            marginBottom: 12,
          }}
        >
          <span style={{ fontSize: 13.5, color: '#4a4a43', fontWeight: 600 }}>Labour Charge</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onUpdate(bay.id, { labourCharge: Math.max(0, labourCharge - 50) });
              }}
              style={{
                width: 28,
                height: 28,
                borderRadius: 8,
                border: '1.5px solid #e4e4d0',
                background: '#f6f6e0',
                cursor: 'pointer',
                fontSize: 16,
                fontWeight: 700,
                color: '#1a1a1a',
              }}
            >
              −
            </button>

            {editingLabour ? (
              <input
                type="number"
                min={0}
                autoFocus
                value={labourInput}
                onClick={(e) => e.stopPropagation()}
                onChange={(e) => setLabourInput(e.target.value)}
                onBlur={commitLabourEdit}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitLabourEdit();
                  if (e.key === 'Escape') setEditingLabour(false);
                }}
                style={{
                  width: 68,
                  padding: '3px 8px',
                  borderRadius: 999,
                  border: '1.5px solid #1a1a1a',
                  background: '#ffffeb',
                  fontSize: 13,
                  fontWeight: 700,
                  textAlign: 'center',
                  fontFamily: 'inherit',
                }}
              />
            ) : (
              <button
                title="Click to enter exact labour amount"
                onClick={(e) => {
                  e.stopPropagation();
                  setLabourInput(String(labourCharge));
                  setEditingLabour(true);
                }}
                style={{
                  fontSize: 14,
                  fontWeight: 700,
                  background: '#ffa946',
                  color: '#1a1a1a',
                  padding: '3px 10px',
                  borderRadius: 999,
                  minWidth: 56,
                  textAlign: 'center',
                  border: 'none',
                  cursor: 'text',
                  fontFamily: 'inherit',
                }}
              >
                ₹{labourCharge}
              </button>
            )}

            <button
              onClick={(e) => {
                e.stopPropagation();
                onUpdate(bay.id, { labourCharge: labourCharge + 50 });
              }}
              style={{
                width: 28,
                height: 28,
                borderRadius: 8,
                border: '1.5px solid #e4e4d0',
                background: '#f6f6e0',
                cursor: 'pointer',
                fontSize: 16,
                fontWeight: 700,
                color: '#1a1a1a',
              }}
            >
              +
            </button>
          </div>
        </div>

        {/* Grand Total */}
        <div
          style={{
            display: 'flex',
            alignItems: 'baseline',
            justifyContent: 'space-between',
            marginBottom: 16,
          }}
        >
          <span style={{ fontSize: 14, fontWeight: 700, color: '#1a1a1a' }}>Grand Total</span>
          <span style={{ fontSize: 26, fontWeight: 800, color: bay.paid ? '#034f46' : '#1a1a1a' }}>
            ₹{grandTotal.toLocaleString('en-IN')}
          </span>
        </div>

        {/* Action Buttons */}
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onWhatsAppBill(bay);
            }}
            style={{
              background: '#121211',
              color: '#ffffeb',
              borderRadius: 12,
              padding: '10px 14px',
              border: 'none',
              fontWeight: 700,
              cursor: 'pointer',
              fontSize: 13,
              fontFamily: 'inherit',
              flex: 1.2,
            }}
          >
            📲 WhatsApp UPI Bill
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onSpeakTotal(bay);
            }}
            style={{
              background: '#f6f6e0',
              border: '1.5px solid #e4e4d0',
              borderRadius: 12,
              padding: '10px 12px',
              fontWeight: 700,
              color: '#1a1a1a',
              cursor: 'pointer',
              fontSize: 13,
              fontFamily: 'inherit',
              flex: 1,
            }}
          >
            🔊 Speak Total
          </button>
        </div>
      </div>
    </div>
  );
}
