import { notFound } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default function LocaleCatchAllNotFound(): never {
  notFound();
}
