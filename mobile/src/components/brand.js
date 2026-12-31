import React from 'react';
import { ActivityIndicator, Image, StyleSheet, Text, View } from 'react-native';
import { useApp } from '../context/AppContext';
import { colors, fonts, glow } from '../theme';
import { Pressy } from './motion';
import { GoldFill, Icon, Txt } from './ui';

// The black and gold look from the client's designs. Matches module/user/components/brand.jsx on the website.

/** The logo picture's width for each unit of size, and its width over height. */
const LOGO_WIDTH = 2.7;
const LOGO_SHAPE = 728 / 711;

/**
 * ALLU above BABA in tall gold capitals (docs/brand, the client's request of 16 Dec 2026). When an admin uploads a logo
 * (Banners, "App logo"), that picture is shown instead. onImage: the logo sits on a photo, so its line stays bright.
 */
export function Logo({ size = 40, tagline, onImage }) {
  const { banners } = useApp();
  const custom = banners.find(b => b.placement === 'logo' && b.image_url);
  if (custom) {
    return (
      <Image
        source={{ uri: custom.image_url }}
        accessibilityRole="header"
        accessibilityLabel="Allu Baba"
        resizeMode="contain"
        style={{ width: size * 3.4, height: size * (tagline ? 2.6 : 2.2) }}
      />
    );
  }
  return (
    <View style={s.logo} accessibilityRole="header" accessibilityLabel="Allu Baba">
      <Image source={require('../assets/brands/logo.png')} style={{ width: size * LOGO_WIDTH, height: (size * LOGO_WIDTH) / LOGO_SHAPE }} />
      {tagline ? (
        <Text style={[s.tagline, onImage && s.taglineOnImage, { fontSize: Math.max(10, size * 0.3) }]}>{tagline}</Text>
      ) : null}
    </View>
  );
}

/** The official YouTube and Instagram app icons, for links to those apps. */
const BRAND_ICONS = {
  youtube: require('../assets/brands/youtube.png'),
  instagram: require('../assets/brands/instagram.png'),
  facebook: require('../assets/brands/facebook.png'),
};
export function BrandIcon({ name, size = 28, round }) {
  return (
    <Image
      source={BRAND_ICONS[name]}
      accessible={false}
      style={{ width: size, height: size, borderRadius: round ? size / 2 : size * 0.23 }}
    />
  );
}

/** Gold script for short lines such as "Be a part of Allu Baba!". */
export const Script = ({ children, size = 20, style }) => (
  <Text style={[s.script, { fontSize: size, lineHeight: size * 1.3 }, style]}>
    {children}
    {/* Android cuts the slanted last letter at the end of the text, so a space keeps room for it. */}
    {typeof children === 'string' ? ' ' : null}
  </Text>
);

/** The tick: blue for verified fans, green for super admins, white (off) for a profile that isn't verified yet (the client's sheet of 26 Dec 2026). */
export function Verified({ size = 16, label, off, superAdmin }) {
  return (
    <View
      accessible
      accessibilityLabel={label}
      style={[s.seal, off && s.sealOff, superAdmin && s.sealSuper, { width: size, height: size, borderRadius: size / 2 }]}
    >
      <Icon name="check" size={size * 0.68} color={off && !superAdmin ? '#5F6B7A' : '#fff'} />
    </View>
  );
}

/** The tick next to someone's name. Shows nothing for a fan who isn't verified, except where always is set. */
export function PersonTick({ person, size, always }) {
  const { t } = useApp();
  if (person?.super_admin) return <Verified superAdmin size={size} label={t('post.superAdmin')} />;
  if (person?.verified) return <Verified size={size} label={t('post.verified')} />;
  return always ? <Verified off size={size} label={t('me.notVerified')} /> : null;
}

/** A small rounded button, such as Follow, Join or Following. on fills it with gold. */
export function Pill({ title, icon, on, onPress, busy, label, style, small }) {
  return (
    <Pressy
      accessibilityRole="button"
      accessibilityLabel={label ?? title}
      accessibilityState={{ busy: Boolean(busy) }}
      disabled={busy}
      onPress={onPress}
      scaleTo={0.92}
      style={[s.pill, on && s.pillOn, style]}
    >
      {on && <GoldFill />}
      {busy ? (
        <ActivityIndicator size="small" color={on ? colors.onAccent : colors.accent} />
      ) : (
        <>
          {icon && (
            <Icon name={icon} size={14} color={on ? colors.onAccent : colors.accent} />
          )}
          <Txt
            kind="small"
            color={on ? colors.onAccent : colors.cream}
            style={[s.pillText, small && s.pillSmall]}
            numberOfLines={1}
          >
            {title}
          </Txt>
        </>
      )}
    </Pressy>
  );
}

/** A dark card with a thin gold edge and a soft gold glow. */
export const GoldCard = ({ style, children, ...props }) => (
  <View {...props} style={[s.card, style]}>
    {children}
  </View>
);

const s = StyleSheet.create({
  logo: { alignItems: 'center' },
  script: {
    fontFamily: fonts.script,
    color: colors.accent,
    textShadowColor: 'rgba(245, 184, 58, 0.55)',
    textShadowRadius: 10,
  },
  tagline: {
    marginTop: 2,
    marginLeft: 6,
    color: colors.accent,
    fontFamily: fonts.script,
  },
  taglineOnImage: { color: colors.gold, textShadowColor: 'rgba(0, 0, 0, 0.8)', textShadowRadius: 4 },
  seal: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1D8FE8',
  },
  sealOff: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#9AA5B1' },
  sealSuper: { backgroundColor: '#1F9D55', borderWidth: 0 },
  pill: {
    minHeight: 30,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: colors.accent,
    borderRadius: 16,
  },
  pillOn: { borderColor: colors.accentLight, backgroundColor: colors.gold },
  pillText: { fontWeight: '700', lineHeight: 18 },
  pillSmall: { fontSize: 12, lineHeight: 16 },
  card: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 18,
    backgroundColor: colors.surface,
    boxShadow: glow.soft,
  },
});
