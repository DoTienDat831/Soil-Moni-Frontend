import { useEffect, useState } from "react";

const demoUsers = [
  { id: "u1", username: "alexlee", fullName: "Alex Lee", email: "alex@example.com" },
  { id: "u2", username: "minhnguyen", fullName: "Minh Nguyen", email: "minh@example.com" },
  { id: "u3", username: "samrivera", fullName: "Sam Rivera", email: "sam@example.com" },
];

export default function useUserSearch() {
  const [query, setQuery] = useState("");
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => {
      setLoading(true);
      setError("");
      const value = query.trim().toLowerCase();
      setUsers(value ? demoUsers.filter((user) => `${user.username} ${user.fullName}`.toLowerCase().includes(value)) : []);
      setLoading(false);
    }, 250);
    return () => clearTimeout(timer);
  }, [query]);

  return { query, setQuery, users, loading, error };
}
