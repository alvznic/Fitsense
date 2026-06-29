import { useState, useCallback } from 'react';
import { useFocusEffect } from 'expo-router';
import { DashboardData } from '../types/dashboard';
import { getDashboardData } from '../services/customers.service';

export const useDashboard = () => {
  const [data, setData] = useState<DashboardData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      let isActive = true;

      const fetchData = async () => {
        try {
          setIsLoading(true);
          const dashboardData = await getDashboardData();
          if (isActive) {
            setData(dashboardData);
          }
        } catch (err) {
          if (isActive) {
            setError('Failed to load dashboard data');
          }
        } finally {
          if (isActive) {
            setIsLoading(false);
          }
        }
      };

      fetchData();

      return () => {
        isActive = false;
      };
    }, [])
  );

  return { data, isLoading, error };
};
