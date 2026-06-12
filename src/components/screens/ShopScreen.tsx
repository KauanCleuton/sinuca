import React, { useState } from 'react';
import { useGameStore } from '../../store/gameStore';
import { Button } from '../ui/Button';
import { SHOP_ITEMS } from '../../constants';

type FilterType = 'all' | 'cue' | 'table' | 'theme';

export const ShopScreen: React.FC = () => {
  const { setScreen, player, buyItem, equipItem: equip } = useGameStore();
  const [filter, setFilter] = useState<FilterType>('all');

  const filtered = SHOP_ITEMS.filter(i => filter === 'all' || i.type === filter);

  const isOwned = (id: string, type: string) => {
    const listKey = `${type}s` as 'cues' | 'tables' | 'themes';
    return (player.inventory[listKey] as string[]).includes(id);
  };

  const isEquipped = (id: string, type: string) => {
    const map: Record<string, string> = {
      cue: player.inventory.equippedCue,
      table: player.inventory.equippedTable,
      theme: player.inventory.equippedTheme,
    };
    return map[type] === id;
  };

  const typeLabels: Record<string, string> = { cue: 'Taco', table: 'Mesa', theme: 'Tema', avatar: 'Avatar' };

  return (
    <div style={{
      minHeight: '100vh',
      background: 'radial-gradient(ellipse at 50% 0%, #0d2818 0%, #050a08 60%, #000 100%)',
      padding: 24,
      fontFamily: 'Inter, sans-serif',
      color: '#fff',
    }}>
      <div style={{ maxWidth: 680, margin: '0 auto' }}>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <Button variant="ghost" size="sm" onClick={() => setScreen('home')}>← Voltar</Button>
            <h2 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>🏪 Loja</h2>
          </div>
          <div style={{ fontSize: 16, fontWeight: 700, color: '#FFD700' }}>
            💰 {player.coins.toLocaleString('pt-BR')}
          </div>
        </div>

        {/* Filters */}
        <div style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
          {(['all', 'cue', 'table', 'theme'] as FilterType[]).map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              style={{
                padding: '6px 14px', borderRadius: 20, fontSize: 12, fontWeight: 600, cursor: 'pointer',
                background: filter === f ? '#2ecc71' : 'rgba(255,255,255,0.07)',
                border: `1px solid ${filter === f ? '#2ecc71' : 'rgba(255,255,255,0.1)'}`,
                color: '#fff',
              }}
            >
              {f === 'all' ? 'Todos' : f === 'cue' ? 'Tacos' : f === 'table' ? 'Mesas' : 'Temas'}
            </button>
          ))}
        </div>

        {/* Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: 12 }}>
          {filtered.map(item => {
            const owned = isOwned(item.id, item.type);
            const equipped = isEquipped(item.id, item.type);
            const canAfford = player.coins >= item.price;

            return (
              <div
                key={item.id}
                style={{
                  background: equipped ? 'rgba(46,204,113,0.12)' : owned ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.03)',
                  border: `1px solid ${equipped ? '#2ecc71' : owned ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.07)'}`,
                  borderRadius: 14,
                  padding: 14,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                {/* Preview color swatch */}
                <div style={{
                  height: 50, borderRadius: 8,
                  background: item.color ?? '#888',
                  boxShadow: `0 4px 12px ${item.color ?? '#888'}44`,
                }} />

                <div>
                  <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.4)', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                    {typeLabels[item.type]}
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 700 }}>{item.name}</div>
                  <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.4)', marginTop: 2 }}>{item.description}</div>
                </div>

                {equipped ? (
                  <div style={{ fontSize: 11, color: '#2ecc71', fontWeight: 600 }}>✓ Equipado</div>
                ) : owned ? (
                  <Button
                    variant="secondary" size="sm" fullWidth
                    onClick={() => equip(item.id, item.type as 'cue' | 'table' | 'theme')}
                  >
                    Equipar
                  </Button>
                ) : (
                  <Button
                    variant={canAfford ? 'gold' : 'ghost'} size="sm" fullWidth
                    disabled={!canAfford}
                    onClick={() => buyItem(item.id)}
                  >
                    {item.price === 0 ? 'Grátis' : `💰 ${item.price.toLocaleString()}`}
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
