import { useAppData } from './data/AppData';
import { BottomNav } from './components/Layout';
import { useRoute } from './lib/router';
import { Login } from './pages/Login';
import { Games } from './pages/Games';
import { ReceiptForm } from './pages/ReceiptForm';
import { ReceiptView } from './pages/ReceiptView';
import { Receipts } from './pages/Receipts';
import { AdminFees } from './pages/AdminFees';
import { AdminTeams } from './pages/AdminTeams';
import { AdminAccounts } from './pages/AdminAccounts';

export function App() {
  const { ready, user, role, dataReady, dataError, logout } = useAppData();
  const route = useRoute();

  if (!ready) return <main className="app"><p className="empty">Lädt …</p></main>;
  if (!user) return <Login />;
  if (dataError) {
    return (
      <main className="app">
        <p className="err" role="alert">Vereinsdaten konnten nicht geladen werden: {dataError}</p>
        <button className="btn" onClick={() => window.location.reload()}>Neu laden</button>
        <button className="btn ghost" onClick={logout}>Abmelden</button>
      </main>
    );
  }
  if (role && !dataReady) return <main className="app"><p className="empty">Lädt Quittungen …</p></main>;

  const isAdmin = user.kind === 'admin';
  let page;
  switch (route.name) {
    case 'formular': page = <ReceiptForm key={route.gameId} gameId={route.gameId} />; break;
    case 'bearbeiten': page = <ReceiptForm key={`edit-${route.nr}`} editNr={route.nr} />; break;
    case 'quittung': page = <ReceiptView nr={route.nr} />; break;
    case 'quittungen': page = <Receipts />; break;
    case 'gebuehren': page = isAdmin ? <AdminFees /> : <Games />; break;
    case 'teams': page = isAdmin ? <AdminTeams /> : <Games />; break;
    case 'zugaenge': page = isAdmin ? <AdminAccounts /> : <Games />; break;
    default: page = <Games />;
  }

  return (
    <>
      {page}
      <BottomNav active={route.name} />
    </>
  );
}
