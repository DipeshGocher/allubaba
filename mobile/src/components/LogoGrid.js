import React, { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { colors } from '../theme';
import { Pressy } from './motion';
import { Txt } from './ui';

function SiteLogo({ item }) {
  const [failed, setFailed] = useState(false);
  return (
    <View style={s.logo}>
      {item.logo_url && !failed ? (
        <Image source={{ uri: item.logo_url }} style={s.picture} resizeMode="contain" onError={() => setFailed(true)} />
      ) : (
        <Txt style={s.letter} color="#2B1244">
          {item.name.charAt(0)}
        </Txt>
      )}
    </View>
  );
}

/**
 * Film news websites, two to a row, with the logo filling the card (the client's testing sheet, 29 Dec 2026).
 * items: [{ id, name, logo_url }]. Matches LogoGrid.jsx on the website.
 */
export default function LogoGrid({ items, onPress }) {
  return (
    <View style={s.cells}>
      {items.map(item => (
        <Pressy key={item.id} accessibilityRole="link" accessibilityLabel={item.name} onPress={() => onPress(item)} scaleTo={0.96} style={s.card}>
          <SiteLogo item={item} />
          <Txt style={s.name} color={colors.cream} numberOfLines={1}>
            {item.name}
          </Txt>
        </Pressy>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  cells: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  card: {
    width: '48%',
    overflow: 'hidden',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(245, 184, 58, 0.5)',
    backgroundColor: colors.surface,
  },
  logo: { width: '100%', aspectRatio: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' },
  picture: { width: '100%', height: '100%' },
  letter: { fontSize: 64, lineHeight: 76, fontWeight: '800' },
  name: { paddingVertical: 9, paddingHorizontal: 8, fontSize: 14, lineHeight: 19, fontWeight: '600', textAlign: 'center' },
});
