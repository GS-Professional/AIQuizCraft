import { Compass } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../components/ui';

export default function NotFoundPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16">
      <EmptyState
        icon={<Compass className="size-6" />}
        title="Page not found"
        action={
          <Link to="/" className="font-semibold text-violet-600 hover:underline">
            Go home
          </Link>
        }
      >
        The page you’re looking for doesn’t exist.
      </EmptyState>
    </div>
  );
}
