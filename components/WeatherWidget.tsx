
import React, { useState, useEffect } from 'react';
import { Cloud, Sun, CloudRain, Thermometer, Wind, MapPin } from 'lucide-react';
import { motion } from 'framer-motion';

interface WeatherWidgetProps {
  location: string;
}

const WeatherWidget: React.FC<WeatherWidgetProps> = ({ location }) => {
  const [weather, setWeather] = useState(() => {
    const conditions = [
      { text: 'Ensolarado', icon: <Sun className="text-amber-400" /> },
      { text: 'Parcialmente Nublado', icon: <Cloud className="text-slate-400" /> },
      { text: 'Chuva Leve', icon: <CloudRain className="text-blue-400" /> }
    ];
    const selected = conditions[Math.floor(Math.random() * conditions.length)];
    return {
      temp: 22 + Math.floor(Math.random() * 8),
      condition: selected.text,
      humidity: 50 + Math.floor(Math.random() * 30),
      wind: 5 + Math.floor(Math.random() * 15),
      icon: selected.icon
    };
  });

  useEffect(() => {
    // Simulate weather fetch refresh when location changes
    const conditions = [
      { text: 'Ensolarado', icon: <Sun className="text-amber-400" /> },
      { text: 'Parcialmente Nublado', icon: <Cloud className="text-slate-400" /> },
      { text: 'Chuva Leve', icon: <CloudRain className="text-blue-400" /> }
    ];
    
    const random = Math.floor(Math.random() * conditions.length);
    const selected = conditions[random];
    
    const timer = setTimeout(() => {
      setWeather({
        temp: 22 + Math.floor(Math.random() * 8),
        condition: selected.text,
        humidity: 50 + Math.floor(Math.random() * 30),
        wind: 5 + Math.floor(Math.random() * 15),
        icon: selected.icon
      });
    }, 0);
    return () => clearTimeout(timer);
  }, [location]);

  return (
    <motion.div 
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 flex flex-col justify-between"
    >
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2 text-slate-500">
          <MapPin size={16} />
          <span className="text-xs font-bold uppercase tracking-wider">{location || 'Localização não definida'}</span>
        </div>
        <div className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2 py-1 rounded-full">
          Tempo Real
        </div>
      </div>

      <div className="flex items-center gap-6">
        <div className="p-4 bg-slate-50 rounded-2xl">
          {React.cloneElement(weather.icon as React.ReactElement<{ size?: number }>, { size: 48 })}
        </div>
        <div>
          <div className="flex items-start">
            <span className="text-4xl font-black text-slate-800">{weather.temp}</span>
            <span className="text-xl font-bold text-slate-400 mt-1">°C</span>
          </div>
          <p className="text-sm font-medium text-slate-500">{weather.condition}</p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4 mt-6 pt-6 border-t border-slate-50">
        <div className="flex flex-col items-center gap-1">
          <Thermometer size={16} className="text-slate-400" />
          <span className="text-[10px] font-bold text-slate-400 uppercase">Sensaç.</span>
          <span className="text-xs font-bold text-slate-700">{weather.temp + 2}°C</span>
        </div>
        <div className="flex flex-col items-center gap-1">
          <Wind size={16} className="text-slate-400" />
          <span className="text-[10px] font-bold text-slate-400 uppercase">Vento</span>
          <span className="text-xs font-bold text-slate-700">{weather.wind} km/h</span>
        </div>
        <div className="flex flex-col items-center gap-1">
          <CloudRain size={16} className="text-slate-400" />
          <span className="text-[10px] font-bold text-slate-400 uppercase">Humid.</span>
          <span className="text-xs font-bold text-slate-700">{weather.humidity}%</span>
        </div>
      </div>
    </motion.div>
  );
};

export default WeatherWidget;
