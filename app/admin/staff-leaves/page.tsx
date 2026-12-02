'use client';

import { useEffect, useState } from 'react';

export default function StaffLeavesPage() {
  // Read surname from URL query parameter manually
  const urlParams = new URLSearchParams(window.location.search);
  const surname = urlParams.get('staff_name') || '';
  
  const [leaves, setLeaves] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setTimeout(() => {
      setLeaves([{ id: 1, last_name: surname, first_name: 'Test' }]);
      setLoading(false);
    }, 500);
  }, []);

  return (
    <div className="wrap">
      <h1>Staff Leaves: {surname}</h1>
      {loading && <p>Loading...</p>}
      <p>Loaded {leaves.length} leaves for {surname}</p>
    </div>
  );
}
