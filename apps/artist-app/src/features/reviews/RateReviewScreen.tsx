import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, SafeAreaView } from 'react-native';
import { Colors } from '../../../../../shared/src/theme/colors';
import { Spacing } from '../../../../../shared/src/theme/spacing';
import { Typography } from '../../../../../shared/src/theme/typography';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { useReviewStore } from '../../store';
import { useAppNavigation } from '../../navigation';

export const RateReviewScreen: React.FC = () => {
  const { goBack, navigate, params } = useAppNavigation();
  const addReview = useReviewStore((state: any) => state.addReview);

  const artworkId = params?.artworkId || '';
  const artworkTitle = params?.artworkTitle || 'Artwork';
  const artistName = params?.artistName || 'Artist';

  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const stars = [1, 2, 3, 4, 5];

  const handleSubmit = () => {
    if (!comment) {
      setError('Please share details about your craft experience.');
      return;
    }

    setError('');
    setLoading(true);

    setTimeout(() => {
      addReview(artworkId, artworkTitle, rating, comment);
      setLoading(false);
      Alert.alert(
        'Review Submitted', 
        'Thank you! Your feedback helps us maintain KalaSetu quality and trust guidelines.',
        [
          { text: 'Done', onPress: () => navigate('Dashboard') }
        ]
      );
    }, 1200);
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <SafeAreaView style={styles.safeHeader}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={goBack} activeOpacity={0.8}>
            <Text style={styles.headerIcon}>◀</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Rate and Review</Text>
          <View style={styles.headerEmpty} />
        </View>
      </SafeAreaView>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Product Info Panel */}
        <View style={styles.productPanel}>
          <View style={styles.productBadge}>
            <Text style={styles.badgeText}>★ VERIFIED SELLER</Text>
          </View>
          <View style={styles.productRow}>
            <View style={styles.artworkAvatar}>
              <Text style={styles.avatarEmoji}>🎨</Text>
            </View>
            <View style={styles.productDetails}>
              <Text style={styles.artworkTitle}>{artworkTitle}</Text>
              <Text style={styles.artworkArtist}>Artist: {artistName}</Text>
            </View>
          </View>
        </View>

        <View style={styles.formCard}>
          {/* Touch Stars Rating */}
          <Text style={styles.promptText}>How was your experience?</Text>
          
          <View style={styles.starsContainer}>
            {stars.map(star => {
              const isActive = star <= rating;
              return (
                <TouchableOpacity
                  key={star}
                  onPress={() => setRating(star)}
                  activeOpacity={0.7}
                  style={styles.starTouch}
                >
                  <Text style={[styles.starIcon, isActive && styles.starActive]}>
                    ★
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Description Text Input */}
          <View style={styles.commentWrapper}>
            <Input
              label="YOUR REVIEW"
              placeholder="Write your review here..."
              multiline
              numberOfLines={6}
              style={styles.textArea}
              value={comment}
              onChangeText={(val: string) => { setComment(val); setError(''); }}
              error={error}
            />
          </View>

          {/* Photos Upload placeholder */}
          <Text style={styles.label}>UPLOAD PHOTOS</Text>
          <TouchableOpacity style={styles.uploadBtn} activeOpacity={0.85}>
            <Text style={styles.uploadIcon}>📸</Text>
            <Text style={styles.uploadTitle}>Show it in your home</Text>
            <Text style={styles.uploadSubtitle}>Add up to 5 photos</Text>
          </TouchableOpacity>

          <Button
            title={loading ? 'Submitting...' : 'Submit Review'}
            onPress={handleSubmit}
            loading={loading}
            style={styles.submitBtn}
          />
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  safeHeader: {
    backgroundColor: Colors.white,
    borderBottomWidth: 1,
    borderColor: Colors.border,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.xs,
    paddingBottom: Spacing.md,
    height: 56,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.inputBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.h3,
    fontWeight: Typography.weights.bold,
    color: Colors.secondary,
  },
  headerIcon: {
    fontSize: 16,
    color: Colors.secondary,
  },
  headerEmpty: {
    width: 36,
  },
  scrollContent: {
    padding: Spacing.xl,
  },
  productPanel: {
    backgroundColor: Colors.white,
    borderRadius: Spacing.borderRadiusLg,
    padding: Spacing.xl,
    marginBottom: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: Colors.cardShadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.02,
    shadowRadius: 8,
    elevation: 2,
  },
  productBadge: {
    backgroundColor: Colors.successLight,
    borderRadius: Spacing.borderRadiusSm,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    alignSelf: 'flex-start',
    marginBottom: Spacing.md,
  },
  badgeText: {
    fontFamily: Typography.families.sans,
    fontSize: 9,
    fontWeight: Typography.weights.bold,
    color: Colors.success,
    letterSpacing: 0.5,
  },
  productRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  artworkAvatar: {
    width: 48,
    height: 48,
    borderRadius: Spacing.borderRadiusMd,
    backgroundColor: Colors.inputBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarEmoji: {
    fontSize: 22,
  },
  productDetails: {
    marginLeft: Spacing.md,
  },
  artworkTitle: {
    fontFamily: Typography.families.serif,
    fontSize: Typography.sizes.body + 1,
    fontWeight: Typography.weights.bold,
    color: Colors.secondary,
  },
  artworkArtist: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  formCard: {
    backgroundColor: Colors.white,
    borderRadius: Spacing.borderRadiusLg,
    padding: Spacing.xl,
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: Colors.cardShadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.02,
    shadowRadius: 8,
    elevation: 2,
  },
  promptText: {
    fontFamily: Typography.families.serif,
    fontSize: Typography.sizes.h2 - 2,
    fontWeight: Typography.weights.bold,
    color: Colors.secondary,
    textAlign: 'center',
    marginTop: Spacing.xs,
    marginBottom: Spacing.md,
  },
  starsContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginBottom: Spacing.xl,
  },
  starTouch: {
    paddingHorizontal: Spacing.xs,
  },
  starIcon: {
    fontSize: 36,
    color: Colors.border,
  },
  starActive: {
    color: Colors.goldStar,
  },
  commentWrapper: {
    marginTop: Spacing.xs,
  },
  textArea: {
    height: 120,
    textAlignVertical: 'top',
    paddingVertical: Spacing.sm,
  },
  label: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    fontWeight: Typography.weights.medium,
    color: Colors.textSecondary,
    marginBottom: Spacing.xs,
    textTransform: 'uppercase',
  },
  uploadBtn: {
    height: 150,
    backgroundColor: Colors.white,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: Colors.primary,
    borderRadius: Spacing.borderRadiusLg,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.xs,
    marginBottom: Spacing.xl,
  },
  uploadIcon: {
    fontSize: 28,
    marginBottom: Spacing.xs,
  },
  uploadTitle: {
    fontFamily: Typography.families.serif,
    fontSize: Typography.sizes.bodySm + 1,
    fontWeight: Typography.weights.bold,
    color: Colors.primary,
  },
  uploadSubtitle: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.caption,
    color: Colors.textSecondary,
    marginTop: Spacing.xs,
  },
  submitBtn: {
    width: '100%',
  }
});
