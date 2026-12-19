import { useEffect, useState } from "react";
import API from "../services/api";
import { API_ENDPOINTS } from "../../src/services/endpoints";

// CHANGED (Dec 2026): optional { includeInactive } — Admin / Super Admin only (the server refuses
// anyone else) — adds deactivated employees (is_active = 0) for salary reports. Default unchanged.
const useUsersapi = (options = {}) => {
  const includeInactive = !!options.includeInactive;
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const res = await API.get(
        API_ENDPOINTS.get_user_list,
        includeInactive ? { params: { include_inactive: 1 } } : undefined
      );

      if (res.status === 200) {
        setUsers(res?.data?.data || []);
       console.log(res?.data?.data, "UserList")
      }
    } catch (error) {
      console.log(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [includeInactive]);

  return { users, loading, fetchUsers };
};

export default useUsersapi
