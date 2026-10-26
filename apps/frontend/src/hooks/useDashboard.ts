import { useState, useCallback, useRef } from 'react';
import { useFocusEffect } from 'expo-router';
import { DashboardData } from '../types/dashboard';
import { getDashboardData } from '../services/customers.service';

export const useDashboard = () => {
  const [data, setData] = useState<DashboardData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const activeRef = useRef(true);

  const load = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const dashboardData = await getDashboardData();
      if (activeRef.current) setData(dashboardData);
    } catch (err) {
      if (activeRef.current) setError('Failed to load dashboard data');
    } finally {
      if (activeRef.current) setIsLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      activeRef.current = true;
      load();
      return () => {
        activeRef.current = false;
      };
    }, [load])
  );

  return { data, isLoading, error, reload: load };
};
