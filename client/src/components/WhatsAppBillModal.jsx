import React, { useState } from 'react';

export default function WhatsAppBillModal({ isOpen, onClose, bay, onUpdate }) {
  const [copied, setCopied] = useState(false);

  if (!isOpen || !bay) return null;

  const items = bay.items || [];
  const labourCharge = bay.labourCharge || 0;
  const partsTotal = items.reduce((sum, item) => sum + (item.mrp || 0) * (item.qty || 1), 0);
  const total = partsTotal + labourCharge;
  const registration = bay.registration || bay.regNumber || 'N/A';
  const vehicle = bay.vehicle || bay.vehicleName || 'Two-Wheeler';
  const customerName = bay.customerName || 'Walk-in Customer';
  const phoneDigits = (bay.customerPhone || '').replace(/\D/g, '');
  const waPhone = phoneDigits.length === 10 ? `91${phoneDigits}` : phoneDigits;

  const upiString = `upi://pay?pa=voxi.garage@upi&pn=Voxi%20Auto%20Garage&am=${total}&cu=INR`;
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(upiString)}`;

  const itemLines =
    items.length > 0
      ? items
          .map(
            (item) =>
              `• ${item.oemName} x${item.qty || 1} — ₹${(item.mrp || 0) * (item.qty || 1)}${
                item.slangUsed ? ` (via "${item.slangUsed}")` : ''
              }`
          )
          .join('\n')
      : '• No spare parts added yet';

  const billText = [
    '🔧 *VOXI Auto Garage — Tax Invoice / बिल*',
    '━━━━━━━━━━━━━━━━━━',
    `🏍️ Vehicle: ${vehicle}`,
    `📋 Reg No: ${registration}`,
    `👤 Customer: ${customerName}`,
    '',
    '📦 *Parts Used:*',
    itemLines,
    '',
    `🛠️ Labour Charge: ₹${labourCharge}`,
    '━━━━━━━━━━━━━━━━━━',
    `💰 *GRAND TOTAL: ₹${total.toLocaleString('en-IN')}*`,
    bay.paid ? `✅ Status: PAID (${bay.paymentMethod || 'UPI'})` : '⏳ Status: Payment Pending',
    '',
    `💳 Pay via UPI: voxi.garage@upi`,
    `🔗 ${upiString}`,
    '',
    'Dhanyavaad! Ride safe with VOXI 🇮🇳',
  ].join('\n');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(billText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Copy failed:', err);
    }
  };

  const handleMarkPaid = async (method) => {
    if (!onUpdate) return;
    await onUpdate(bay.id, {
      paid: true,
      paymentMethod: method,
      status: 'Ready for Delivery',
    });
  };

  const handlePrintReceipt = () => {
    const win = window.open('', '_blank', 'width=420,height=640');
    if (!win) return;
    const rows = items
      .map(
        (it) =>
          `<tr><td style="padding:6px 0;border-bottom:1px dashed #ddd;">${it.oemName} ×${it.qty || 1}</td><td style="text-align:right;padding:6px 0;border-bottom:1px dashed #ddd;">₹${(it.mrp || 0) * (it.qty || 1)}</td></tr>`
      )
      .join('');
    win.document.write(`<!doctype html><html><head><title>VOXI Receipt - ${registration}</title></head><body style="font-family:system-ui,sans-serif;max-width:340px;margin:20px auto;color:#111;">
      <h2 style="margin:0;">VOXI Auto Garage</h2>
      <p style="margin:4px 0 12px;font-size:12px;color:#555;">Tax Invoice / ग्राहक बिल</p>
      <div style="font-size:13px;margin-bottom:12px;">
        <strong>${vehicle}</strong> (${registration})<br/>
        Customer: ${customerName}
      </div>
      <table style="width:100%;border-collapse:collapse;font-size:13px;">${rows}
        <tr><td style="padding:8px 0;">Labour Charge</td><td style="text-align:right;">₹${labourCharge}</td></tr>
        <tr style="border-top:2px solid #111;font-weight:800;font-size:16px;"><td style="padding:10px 0;">TOTAL</td><td style="text-align:right;">₹${total.toLocaleString('en-IN')}</td></tr>
      </table>
      <p style="font-size:12px;margin-top:14px;">Status: <strong>${bay.paid ? `PAID (${bay.paymentMethod || 'UPI'})` : 'Pending'}</strong> · UPI: voxi.garage@upi</p>
      <script>window.onload = function(){ window.print(); };</script>
    </body></html>`);
    win.document.close();
  };

  const whatsappUrl = waPhone
    ? `https://wa.me/${waPhone}?text=${encodeURIComponent(billText)}`
    : `https://wa.me/?text=${encodeURIComponent(billText)}`;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-card"
        onClick={(e) => e.stopPropagation()}
        style={{
          background: '#ffffff',
          border: '2px solid #121211',
          borderRadius: 30,
          width: 'min(420px, 94vw)',
          maxHeight: '92vh',
          overflowY: 'auto',
          boxShadow: '0 28px 70px rgba(18, 18, 17, 0.35)',
        }}
      >
        {/* Phone Top Header */}
        <div
          style={{
            background: '#121211',
            color: '#ffffeb',
            padding: '20px 24px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
          }}
        >
          <div>
            <div style={{ fontSize: 18, fontWeight: 800, letterSpacing: '-0.02em' }}>
              VOXI Auto Garage
            </div>
            <div style={{ fontSize: 12, color: '#c9c9b8', marginTop: 2 }}>
              Tax Invoice / ग्राहक बिल · Bhopal
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
              <span
                style={{
                  background: '#f0d7ff',
                  color: '#1a1a1a',
                  padding: '3px 10px',
                  borderRadius: 999,
                  fontSize: 11,
                  fontWeight: 700,
                }}
              >
                {registration}
              </span>
              <span
                style={{
                  background: 'rgba(255,255,255,0.12)',
                  color: '#ffffeb',
                  padding: '3px 10px',
                  borderRadius: 999,
                  fontSize: 11,
                  fontWeight: 600,
                }}
              >
                {vehicle}
              </span>
              {bay.paid && (
                <span
                  style={{
                    background: '#34d399',
                    color: '#1a1a1a',
                    padding: '3px 10px',
                    borderRadius: 999,
                    fontSize: 11,
                    fontWeight: 800,
                  }}
                >
                  ✓ PAID · {bay.paymentMethod || 'UPI'}
                </span>
              )}
            </div>
          </div>

          <button
            onClick={onClose}
            style={{
              background: 'rgba(255,255,255,0.12)',
              color: '#ffffeb',
              border: 'none',
              borderRadius: '50%',
              width: 30,
              height: 30,
              cursor: 'pointer',
              fontSize: 16,
              fontWeight: 700,
            }}
          >
            ×
          </button>
        </div>

        {/* Itemized Bill Body */}
        <div style={{ padding: 24 }}>
          <div style={{ fontSize: 12, color: '#8c8c80', marginBottom: 12 }}>
            Customer: <strong style={{ color: '#1a1a1a' }}>{customerName}</strong>
            {bay.customerPhone ? ` · ${bay.customerPhone}` : ''}
          </div>

          <div
            style={{
              borderTop: '1px solid #e4e4d0',
              borderBottom: '1px solid #e4e4d0',
              padding: '12px 0',
              marginBottom: 14,
            }}
          >
            {items.length === 0 ? (
              <div style={{ fontSize: 13, color: '#8c8c80', textAlign: 'center', padding: '10px 0' }}>
                No parts billed yet
              </div>
            ) : (
              items.map((item, idx) => (
                <div
                  key={idx}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    gap: 12,
                    padding: '6px 0',
                  }}
                >
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 600, color: '#1a1a1a' }}>
                      {item.oemName}
                    </div>
                    {item.slangUsed && (
                      <div style={{ fontSize: 11, color: '#8c8c80' }}>
                        Resolved from "{item.slangUsed}" · Qty {item.qty || 1}
                      </div>
                    )}
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: '#1a1a1a', whiteSpace: 'nowrap' }}>
                    ₹{((item.mrp || 0) * (item.qty || 1)).toLocaleString('en-IN')}
                  </div>
                </div>
              ))
            )}
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, color: '#4a4a43', marginBottom: 10 }}>
            <span>Labour / Service Charge</span>
            <span style={{ fontWeight: 700, color: '#1a1a1a' }}>₹{labourCharge.toLocaleString('en-IN')}</span>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'baseline',
              paddingTop: 12,
              borderTop: '2px dashed #e4e4d0',
              marginBottom: 18,
            }}
          >
            <span style={{ fontSize: 15, fontWeight: 700, color: '#1a1a1a' }}>Grand Total</span>
            <span style={{ fontSize: 28, fontWeight: 800, color: '#034f46' }}>
              ₹{total.toLocaleString('en-IN')}
            </span>
          </div>

          {/* Dynamic UPI QR Code */}
          <div
            style={{
              background: '#f6f6e0',
              border: '1.5px solid #e4e4d0',
              borderRadius: 20,
              padding: 16,
              textAlign: 'center',
              marginBottom: 16,
            }}
          >
            <img
              src={qrUrl}
              alt={`UPI QR for ₹${total}`}
              width={150}
              height={150}
              style={{
                borderRadius: 12,
                background: '#ffffff',
                padding: 8,
                border: '1px solid #e4e4d0',
                display: 'block',
                margin: '0 auto 10px',
              }}
            />
            <div style={{ fontSize: 13, fontWeight: 700, color: '#1a1a1a' }}>
              Scan to Pay ₹{total.toLocaleString('en-IN')} via UPI
            </div>
            <div style={{ fontSize: 11, color: '#8c8c80', marginTop: 2 }}>
              voxi.garage@upi · Instant Zero-Fee Settlement
            </div>
          </div>

          {/* Payment Settlement Row */}
          <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
            {bay.paid ? (
              <button
                onClick={() => onUpdate && onUpdate(bay.id, { paid: false, paymentMethod: null })}
                style={{
                  flex: 1,
                  background: '#d1fae5',
                  color: '#034f46',
                  border: '1.5px solid #34d399',
                  borderRadius: 12,
                  padding: '10px 12px',
                  fontSize: 13,
                  fontWeight: 800,
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                }}
              >
                ✅ Paid via {bay.paymentMethod || 'UPI'} (Click to Undo)
              </button>
            ) : (
              <>
                <button
                  onClick={() => handleMarkPaid('UPI')}
                  style={{
                    flex: 1,
                    background: '#34d399',
                    color: '#1a1a1a',
                    border: '1.5px solid #1a1a1a',
                    borderRadius: 12,
                    padding: '10px 12px',
                    fontSize: 12.5,
                    fontWeight: 800,
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                  }}
                >
                  ✅ Mark Paid (UPI)
                </button>
                <button
                  onClick={() => handleMarkPaid('Cash')}
                  style={{
                    flex: 1,
                    background: '#ffa946',
                    color: '#1a1a1a',
                    border: '1.5px solid #1a1a1a',
                    borderRadius: 12,
                    padding: '10px 12px',
                    fontSize: 12.5,
                    fontWeight: 800,
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                  }}
                >
                  💵 Mark Paid (Cash)
                </button>
              </>
            )}
          </div>

          {/* Share & Print Actions */}
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              onClick={handleCopy}
              style={{
                flex: 1,
                background: copied ? '#6bd49f' : '#f6f6e0',
                color: '#1a1a1a',
                border: '1.5px solid #e4e4d0',
                borderRadius: 12,
                padding: '10px 10px',
                fontSize: 12.5,
                fontWeight: 700,
                cursor: 'pointer',
                fontFamily: 'inherit',
              }}
            >
              {copied ? '✅ Copied' : '📋 Copy'}
            </button>

            <button
              onClick={handlePrintReceipt}
              style={{
                flex: 1,
                background: '#f6f6e0',
                color: '#1a1a1a',
                border: '1.5px solid #e4e4d0',
                borderRadius: 12,
                padding: '10px 10px',
                fontSize: 12.5,
                fontWeight: 700,
                cursor: 'pointer',
                fontFamily: 'inherit',
              }}
            >
              🖨️ Print / PDF
            </button>

            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                flex: 1.4,
                background: '#034f46',
                color: '#ffffeb',
                borderRadius: 12,
                padding: '10px 12px',
                fontSize: 12.5,
                fontWeight: 700,
                textDecoration: 'none',
                textAlign: 'center',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 4,
              }}
            >
              📲 WhatsApp
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
