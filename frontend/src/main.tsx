import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { AppRoutes } from './app/App';
import { DataProvider } from './app/provider';
import 'leaflet/dist/leaflet.css';
import './styles/app.css';

const mode = import.meta.env.VITE_DATA_MODE ?? 'live';
const router = mode === 'live' ? createBrowserRouter([{ path: '*', element: <AppRoutes /> }]) : null;
createRoot(document.getElementById('root')!).render(<StrictMode>{router ? <DataProvider><RouterProvider router={router} /></DataProvider> : <main className="configuration-error"><h1>Kết nối dữ liệu chưa được hỗ trợ</h1><p>VITE_DATA_MODE phải là live. Ứng dụng không sử dụng dữ liệu giả.</p></main>}</StrictMode>);
