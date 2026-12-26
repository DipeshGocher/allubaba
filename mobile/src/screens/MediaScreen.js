import { useIsFocused, useNavigation, useRoute } from '@react-navigation/native';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Image, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Video from 'react-native-video';
import { PersonTick } from '../components/brand';
import { setPlaying } from '../components/PostCard';
import { Avatar, Icon, IconButton, Txt } from '../components/ui';
import { YouTubeFrame } from '../components/YouTubeFrame';
import { useApp } from '../context/AppContext';
import { usePaged } from '../hooks';
import { slidesOf, youtubeThumb } from '../lib/video';

// Photos and videos full screen (the client's call of 26 Dec 2026): it opens on the one that was tapped, and swiping up
// goes on to the next photos, or the next videos. In a fan club it stays with that club's posts.
// Matches module/user/components/MediaViewer.jsx on the website, so change both together.

function VideoSlide({ slide, active, onEnd }) {
  const { t } = useApp();
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  // Only the video on screen downloads and plays.
  if (!active) return <Icon name="play" size={48} color="#fff" />;
  if (failed) return <Txt color="#fff">{t('post.videoError')}</Txt>;
  return (
    <>
      <Video
        source={{ uri: slide.url }}
        style={StyleSheet.absoluteFill}
        controls
        resizeMode="contain"
        onLoad={() => setLoading(false)}
        onEnd={onEnd}
        onError={() => setFailed(true)}
      />
      {loading && <ActivityIndicator color="#fff" size="large" />}
    </>
  );
}

function Slide({ slide, height, active, onEnd }) {
  const { t } = useApp();
  const navigation = useNavigation();
  const { post } = slide;
  return (
    <View style={{ height }}>
      <View style={s.stage}>
        {slide.kind === 'photo' && (
          <Image source={{ uri: slide.url }} style={StyleSheet.absoluteFill} resizeMode="contain" accessibilityLabel={t('post.photo', { n: slide.n, total: slide.total })} />
        )}
        {slide.kind === 'video' && <VideoSlide slide={slide} active={active} onEnd={onEnd} />}
        {slide.kind === 'youtube' &&
          (active ? <YouTubeFrame id={slide.id} style={s.youtube} /> : <Image source={{ uri: youtubeThumb(slide.id) }} style={s.youtube} resizeMode="cover" />)}
      </View>
      <Pressable accessibilityRole="button" onPress={() => navigation.navigate('Post', { id: post.id })} style={s.about}>
        {post.author && <Avatar person={post.author} size={36} />}
        <View style={s.flex}>
          <View style={s.name}>
            <Txt kind="label" color="#fff" numberOfLines={1} style={s.shrink}>
              {post.author?.display_name}
            </Txt>
            <PersonTick person={post.author} size={14} />
          </View>
          {post.body ? (
            <Txt kind="small" color="#D8D8D8" numberOfLines={2}>
              {post.body}
            </Txt>
          ) : null}
        </View>
        {slide.total > 1 && (
          <Txt kind="small" color="#D8D8D8">
            {slide.n}/{slide.total}
          </Txt>
        )}
      </Pressable>
    </View>
  );
}

export function MediaScreen() {
  const { t } = useApp();
  const navigation = useNavigation();
  const focused = useIsFocused();
  const insets = useSafeAreaInsets();
  const { post, start = 0 } = useRoute().params;
  const kind = post.kind === 'photo' ? 'photo' : 'video';
  const more = usePaged('/posts', { feed: 'latest', media: kind, ...(post.club && { club_id: post.club.id }) });
  const slides = useMemo(
    () => [...slidesOf(post, kind), ...more.items.filter(p => p.id !== post.id).flatMap(p => slidesOf(p, kind))],
    [post, kind, more.items],
  );
  const [height, setHeight] = useState(0);
  const [index, setIndex] = useState(start);
  const list = useRef(null);
  useEffect(() => setPlaying(null), []); // stops a YouTube video that was playing in the feed
  const next = () => {
    if (index + 1 < slides.length) {
      list.current?.scrollToIndex({ index: index + 1 });
      setIndex(index + 1);
    }
  };
  return (
    <View style={[s.page, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <View style={s.flex} onLayout={e => setHeight(Math.floor(e.nativeEvent.layout.height))}>
        {height > 0 && (
          <FlatList
            ref={list}
            data={slides}
            extraData={focused ? index : -1}
            keyExtractor={slide => slide.key}
            renderItem={({ item, index: i }) => <Slide slide={item} height={height} active={focused && i === index} onEnd={next} />}
            getItemLayout={(_, i) => ({ length: height, offset: height * i, index: i })}
            initialScrollIndex={start}
            initialNumToRender={1}
            maxToRenderPerBatch={2}
            windowSize={3}
            pagingEnabled
            showsVerticalScrollIndicator={false}
            onMomentumScrollEnd={e => setIndex(Math.round(e.nativeEvent.contentOffset.y / height))}
            onEndReachedThreshold={2}
            onEndReached={() => {
              if (more.hasNextPage && !more.isFetchingNextPage && !more.isFetchNextPageError) more.fetchNextPage();
            }}
          />
        )}
      </View>
      <View style={[s.close, { top: insets.top + 8 }]}>
        <IconButton icon="x" color="#fff" label={t('common.close')} onPress={() => navigation.goBack()} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#000' },
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  youtube: { width: '100%', aspectRatio: 16 / 9 },
  about: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 64, paddingHorizontal: 16, paddingVertical: 10 },
  name: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  close: { position: 'absolute', right: 8, borderRadius: 24, backgroundColor: 'rgba(0, 0, 0, 0.5)' },
});
