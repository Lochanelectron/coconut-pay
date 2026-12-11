import { Link } from "react-router-dom";

export default function Placeholder({ title }) {
  return (
    <div className="page">
      <h1>{title}</h1>
      <p>🥥 Coming soon.</p>
      <Link to="/" className="btn">Back home</Link>
    </div>
  );
}