import React, { useState } from 'react';
import './Account.css';

const AccountSidebar = ({ current, setCurrent }) => (
  <nav className="account-sidebar" aria-label="Account Navigation">
    <ul>
      <li className={current==='profile' ? 'active' : ''} tabIndex={0} onClick={()=>setCurrent('profile')}><span role="img" aria-label="User">👤</span> User Details</li>
      <li className={current==='orders' ? 'active' : ''} tabIndex={0} onClick={()=>setCurrent('orders')}><span role="img" aria-label="Orders">📦</span> Your Orders</li>
      <li className={current==='events' ? 'active' : ''} tabIndex={0} onClick={()=>setCurrent('events')}><span role="img" aria-label="Events">🎫</span> Your Events</li>
      <li className={current==='notifications' ? 'active' : ''} tabIndex={0} onClick={()=>setCurrent('notifications')}><span role="img" aria-label="Notifications">🔔</span> Notifications</li>
      <li className={current==='payment' ? 'active' : ''} tabIndex={0} onClick={()=>setCurrent('payment')}><span role="img" aria-label="Payment Methods">💳</span> Payment Methods</li>
      <li className={current==='payouts' ? 'active' : ''} tabIndex={0} onClick={()=>setCurrent('payouts')}><span role="img" aria-label="Payouts">🏦</span> Payouts/Tax</li>
      <li className={current==='sessions' ? 'active' : ''} tabIndex={0} onClick={()=>setCurrent('sessions')}><span role="img" aria-label="Sessions">💻</span> Sessions</li>
      <li className={current==='danger' ? 'active' : ''} tabIndex={0} onClick={()=>setCurrent('danger')}><span role="img" aria-label="Danger Zone">⚠️</span> Danger Zone</li>
    </ul>
  </nav>
);

const Skeleton = ({ width, height, style }) => (
  <div className="skeleton" style={{ width, height, ...style }} aria-hidden="true"></div>
);

const ProfileSection = () => (
  <section className="account-section">
    <div className="profile-card card">
      <Skeleton width={80} height={80} style={{ borderRadius: '50%' }} />
      <div className="profile-info">
        <Skeleton width={160} height={24} />
        <Skeleton width={120} height={18} />
        <Skeleton width={200} height={18} />
      </div>
      <div className="profile-actions">
        <button className="btn primary">Edit Profile</button>
        <button className="btn">Change Password</button>
        <button className="btn">Manage 2FA</button>
      </div>
    </div>
    {/* Add more fields, forms, and validation logic as needed */}
  </section>
);

const OrdersSection = () => (
  <section className="account-section">
    <div className="card">
      <Skeleton width="100%" height={40} />
      <Skeleton width="100%" height={160} />
    </div>
  </section>
);

const EventsSection = () => (
  <section className="account-section">
    <div className="card">
      <Skeleton width="100%" height={40} />
      <Skeleton width="100%" height={160} />
    </div>
  </section>
);

const Placeholder = ({ label }) => (
  <section className="account-section">
    <div className="card">
      <Skeleton width="100%" height={40} />
      <div style={{ textAlign: 'center', color: '#FFD600', marginTop: 24 }}>{label} coming soon...</div>
    </div>
  </section>
);

export default function Account() {
  const [current, setCurrent] = useState('profile');
  return (
    <div className="account-layout">
      <AccountSidebar current={current} setCurrent={setCurrent} />
      <main className="account-main">
        {current === 'profile' && <ProfileSection />}
        {current === 'orders' && <OrdersSection />}
        {current === 'events' && <EventsSection />}
        {['notifications','payment','payouts','sessions','danger'].includes(current) && <Placeholder label={current.replace(/^[a-z]/,c=>c.toUpperCase())} />}
      </main>
    </div>
  );
}
