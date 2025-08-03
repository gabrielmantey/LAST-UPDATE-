import { db } from './firebase-init.js';
import { collection, getDocs } from 'firebase/firestore';
import { getAuth, onAuthStateChanged } from 'firebase/auth';

// Utility function to generate a unique color
function generateColors(count) {
  const colors = [
    '#1976d2', '#388e3c', '#f57c00', '#d32f2f',
    '#7b1fa2', '#0288d1', '#c2185b', '#00796b'
  ];
  return Array.from({ length: count }, (_, i) => colors[i % colors.length]);
}

// Chart rendering logic
async function renderCharts() {
  const querySnapshot = await getDocs(collection(db, 'candidates'));
  const container = document.getElementById('charts-container');

  // Group candidates by position
  const grouped = {};
  querySnapshot.forEach((doc) => {
    const data = doc.data();
    const position = data.position || 'Unspecified';
    if (!grouped[position]) grouped[position] = [];
    grouped[position].push(data);
  });

  container.innerHTML = ''; // Clear previous content

  Object.entries(grouped).forEach(([position, candidates], index) => {
    const section = document.createElement('section');

    const title = document.createElement('h2');
    title.textContent = position;
    section.appendChild(title);

    const canvas = document.createElement('canvas');
    canvas.id = `chart-${index}`;
    section.appendChild(canvas);

    container.appendChild(section);

    const names = candidates.map(c => {
      const first = c.firstname || 'Unknown';
      const last = c.lastname || '';
      return `${first} ${last}`.trim();
    });

    const votes = candidates.map(c => Number(c.votes) || 0);
    const colors = generateColors(candidates.length);

    new Chart(canvas, {
      type: 'bar',
      data: {
        labels: names,
        datasets: [{
          label: 'Votes',
          data: votes,
          backgroundColor: colors
        }]
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        plugins: {
          legend: { display: false },
          title: { display: false },
          tooltip: {
            callbacks: {
              label: function(ctx) {
                return `${ctx.label}: ${ctx.parsed.x} votes`;
              }
            }
          }
        },
        scales: {
          x: {
            beginAtZero: true,
            ticks: { precision: 0 }
          }
        }
      }
    });
  });
}

// CSV Download
function setupDownloadButton() {
  document.getElementById('download-btn').addEventListener('click', async () => {
    const querySnapshot = await getDocs(collection(db, 'candidates'));
    const rows = [['Full Name', 'Position', 'Votes']];
    querySnapshot.forEach(doc => {
      const data = doc.data();
      const name = `${data.firstname || 'Unknown'} ${data.lastname || ''}`.trim();
      rows.push([
        name,
        data.position || 'Unspecified',
        data.votes || 0
      ]);
    });

    const csv = rows.map(r => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = url;
    a.download = 'voting-results.csv';
    a.click();
    URL.revokeObjectURL(url);
  });
}

// 🔐 Firebase Auth check
const auth = getAuth();
onAuthStateChanged(auth, (user) => {
  if (user) {
    // ✅ Logged in: show charts + enable download
    renderCharts();
    setupDownloadButton();
  } else {
    // 🚫 Not logged in: redirect
    window.location.href = 'login.html';
  }
});