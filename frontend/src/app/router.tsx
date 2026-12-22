import { createBrowserRouter } from 'react-router-dom';
import { PublicLayout } from '@/layouts/PublicLayout';
import { AdminLayout } from '@/layouts/AdminLayout';
import { AdminAuthProvider } from '@/features/admin/AdminAuthProvider';
import { AdminOnly } from '@/routes/AdminOnly';
import { HomePage } from '@/pages/HomePage';
import { OrderPage } from '@/pages/OrderPage';
import { FutsalOrderPage } from '@/pages/FutsalOrderPage';
import { PaymentPage } from '@/pages/PaymentPage';
import { TiketSayaPage } from '@/pages/TiketSayaPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { AdminLoginPage } from '@/pages/admin/AdminLoginPage';
import { AdminOverviewPage } from '@/pages/admin/AdminOverviewPage';
import { AdminOrdersPage } from '@/pages/admin/AdminOrdersPage';
import { AdminOrderDetailPage } from '@/pages/admin/AdminOrderDetailPage';
import { AdminTiketAcaraPage } from '@/pages/admin/AdminTiketAcaraPage';
import { AdminFutsalPage } from '@/pages/admin/AdminFutsalPage';
import { AdminOfflinePage } from '@/pages/admin/AdminOfflinePage';
import { AdminScanPage } from '@/pages/admin/AdminScanPage';

export const router = createBrowserRouter([
  {
    element: <PublicLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'pesan', element: <OrderPage /> },
      { path: 'pesan-futsal', element: <FutsalOrderPage /> },
      { path: 'bayar/:kode', element: <PaymentPage /> },
      { path: 'tiket-saya', element: <TiketSayaPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
  {
    path: 'admin/login',
    element: <AdminLoginPage />,
  },
  {
    path: 'admin',
    element: (
      <AdminAuthProvider>
        <AdminLayout />
      </AdminAuthProvider>
    ),
    children: [
      {
        index: true,
        element: (
          <AdminOnly>
            <AdminOverviewPage />
          </AdminOnly>
        ),
      },
      {
        path: 'pesanan',
        element: (
          <AdminOnly>
            <AdminOrdersPage />
          </AdminOnly>
        ),
      },
      {
        path: 'pesanan/:id',
        element: (
          <AdminOnly>
            <AdminOrderDetailPage />
          </AdminOnly>
        ),
      },
      {
        path: 'futsal',
        element: (
          <AdminOnly>
            <AdminFutsalPage />
          </AdminOnly>
        ),
      },
      {
        path: 'tiket',
        element: (
          <AdminOnly>
            <AdminTiketAcaraPage />
          </AdminOnly>
        ),
      },
      {
        path: 'offline',
        element: (
          <AdminOnly>
            <AdminOfflinePage />
          </AdminOnly>
        ),
      },
      { path: 'scan', element: <AdminScanPage /> },
    ],
  },
]);
