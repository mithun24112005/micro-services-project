import { Link } from 'react-router-dom';
import { Aperture } from 'lucide-react';

export default function Brand() {
  return <Link className="brand" to="/home" aria-label="Lattice home">
    <span className="brand-mark"><Aperture size={17} strokeWidth={2.5} /></span>
    <span>Lattice</span>
  </Link>;
}
