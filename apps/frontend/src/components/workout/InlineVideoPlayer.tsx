import React, { useEffect } from 'react';
import { View, StyleSheet, Platform, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as WebBrowser from 'expo-web-browser';

let ExpoVideo: any = null;
try {
  ExpoVideo = require('expo-video');
} catch {
  ExpoVideo = null;
}

interface InlineVideoPlayerProps {
  videoUrl: string;
}

export const InlineVideoPlayer: React.FC<InlineVideoPlayerProps> = ({ videoUrl }) => {
  if (Platform.OS === 'web') {
    return (
      // @ts-ignore
      <video
        src={videoUrl}
        controls
        autoPlay
        muted
        loop
        playsInline
        style={{ width: '100%', height: '100%', objectFit: 'contain', backgroundColor: '#020617' }}
      />
    );
  }

  if (ExpoVideo?.useVideoPlayer && ExpoVideo?.VideoView) {
    return <NativeVideoPlayer key={videoUrl} videoUrl={videoUrl} />;
  }

  return <FallbackVideoPlayer key={videoUrl} videoUrl={videoUrl} />;
};

const NativeVideoPlayer: React.FC<InlineVideoPlayerProps> = ({ videoUrl }) => {
  const player = ExpoVideo.useVideoPlayer(videoUrl, (p: any) => {
    p.loop = true;
    p.muted = true;
    p.play();
  });

  useEffect(() => {
    try {
      player?.play();
    } catch {}
  }, [player]);

  const VideoViewComponent = ExpoVideo.VideoView;

  return (
    <View style={styles.container}>
      <VideoViewComponent
        player={player}
        style={styles.video}
        contentFit="contain"
        nativeControls={true}
      />
    </View>
  );
};

const FallbackVideoPlayer: React.FC<InlineVideoPlayerProps> = ({ videoUrl }) => {
  const handleOpen = async () => {
    try {
      await WebBrowser.openBrowserAsync(videoUrl, {
        presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET,
        toolbarColor: '#0F172A',
        controlsColor: '#FFFFFF',
        showTitle: true,
      });
    } catch {}
  };

  return (
    <View style={styles.fallbackContainer}>
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={handleOpen}
        style={styles.fallbackButton}
      >
        <View style={styles.playIconContainer}>
          <Ionicons name="play" size={24} color="#FFFFFF" style={{ marginLeft: 2 }} />
        </View>
        <Text style={styles.fallbackTitle}>Watch Technique Video</Text>
        <Text style={styles.fallbackSubtitle}>Tap to play video sheet</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    height: '100%',
    backgroundColor: '#020617',
    alignItems: 'center',
    justifyContent: 'center',
  },
  video: {
    width: '100%',
    height: '100%',
  },
  fallbackContainer: {
    width: '100%',
    height: '100%',
    backgroundColor: '#020617',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fallbackButton: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  playIconContainer: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#E61E4D',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  fallbackTitle: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  fallbackSubtitle: {
    color: '#94A3B8',
    fontSize: 11,
    marginTop: 2,
  },
});
