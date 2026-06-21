import React, { createContext, useState, useEffect, useContext } from 'react';
import api from '../utils/api';
import { AuthContext } from './AuthContext';

export const FavoritesContext = createContext();

export const FavoritesProvider = ({ children }) => {
  const { user } = useContext(AuthContext);
  const [favorites, setFavorites] = useState([]);
  const [loadingFavorites, setLoadingFavorites] = useState(true);

  const fetchFavorites = async () => {
    if (!user) {
      setFavorites([]);
      setLoadingFavorites(false);
      return;
    }

    try {
      setLoadingFavorites(true);
      const res = await api.get('/favorites');
      if (res.data.success) {
        // Store just the property IDs for easy lookup in cards
        setFavorites(res.data.properties.map(p => p._id));
      }
    } catch (error) {
      console.error("Failed to fetch favorites:", error);
    } finally {
      setLoadingFavorites(false);
    }
  };

  useEffect(() => {
    fetchFavorites();
  }, [user]);

  const toggleFavorite = async (propertyId) => {
    if (!user) return false;

    const isFav = favorites.includes(propertyId);
    
    // Optimistic update
    if (isFav) {
      setFavorites(prev => prev.filter(id => id !== propertyId));
    } else {
      setFavorites(prev => [...prev, propertyId]);
    }

    try {
      if (isFav) {
        await api.delete(`/favorites/${propertyId}`);
      } else {
        await api.post(`/favorites/${propertyId}`);
      }
      return true;
    } catch (error) {
      // Revert optimistic update on error
      if (isFav) {
        setFavorites(prev => [...prev, propertyId]);
      } else {
        setFavorites(prev => prev.filter(id => id !== propertyId));
      }
      console.error("Failed to toggle favorite:", error);
      return false;
    }
  };

  return (
    <FavoritesContext.Provider value={{ favorites, loadingFavorites, toggleFavorite, fetchFavorites }}>
      {children}
    </FavoritesContext.Provider>
  );
};
