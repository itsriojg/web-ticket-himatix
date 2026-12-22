import { Link } from 'react-router-dom';
import { Container } from '@/components/ui/Container';
import { EmptyState } from '@/components/ui/Card';
import { buttonClasses } from '@/components/ui/Button';
import { Icon } from '@/components/Icon';

export function NotFoundPage() {
  return (
    <Container className="py-20">
      <EmptyState
        icon="search"
        title="Halaman tidak ditemukan"
        description="Sepertinya halaman yang kamu cari tidak tersedia atau sudah dipindahkan."
        action={
          <Link to="/" className={buttonClasses('primary', 'md')}>
            <Icon name="home" className="h-4 w-4" />
            Kembali ke Beranda
          </Link>
        }
      />
    </Container>
  );
}
