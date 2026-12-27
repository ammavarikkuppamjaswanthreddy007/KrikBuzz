import { Link } from 'react-router-dom';

export function toPlayerSlug(rawName: string): string {
  return rawName
    .replace(/\([^)]*\)/g, '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

interface PlayerLinkProps {
  name: string;
  className?: string;
  children?: React.ReactNode;
}

/**
 * Clickable player link matching backend `cricketHubService` player slug IDs.
 */
export function PlayerLink({ name, className = '', children }: PlayerLinkProps) {
  const slug = toPlayerSlug(name);
  return (
    <Link
      to={`/players/${slug}`}
      className={`hover:text-[#0f8a4f] hover:underline ui-transition ${className}`}
    >
      {children ?? name}
    </Link>
  );
}
