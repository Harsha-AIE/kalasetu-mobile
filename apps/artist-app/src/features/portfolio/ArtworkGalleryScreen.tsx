import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image, TextInput, Modal, SafeAreaView, Dimensions as RNUtils } from 'react-native';
import { Colors } from '../../../../../shared/src/theme/colors';
import { Spacing } from '../../../../../shared/src/theme/spacing';
import { Typography } from '../../../../../shared/src/theme/typography';
import { Badge } from '../../components/Badge';
import { usePortfolioStore } from '../../store';
import { useAppNavigation } from '../../navigation';

const { width } = RNUtils.get('window');

const CATEGORIES = [
  'All',
  'Abstract',
  'Folk Art',
  'Portraits',
  'Contemporary',
  'Traditional',
  'Digital Art',
  'Mural'
];

export const ArtworkGalleryScreen: React.FC = () => {
  const { goBack, navigate } = useAppNavigation();
  const { artworks, deleteArtwork } = usePortfolioStore();

  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedArt, setSelectedArt] = useState<any | null>(null);

  // Filter logic
  const filteredArtworks = artworks.filter(art => {
    const matchesCategory = selectedCategory === 'All' || art.category === selectedCategory;
    const matchesSearch = art.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      art.medium.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const handleDelete = (id: string) => {
    deleteArtwork(id);
    setSelectedArt(null);
  };

  const handleEdit = () => {
    const art = selectedArt;
    setSelectedArt(null);
    navigate('UploadArtwork', { artwork: art });
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <SafeAreaView style={styles.safeHeader}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={goBack} activeOpacity={0.8}>
            <Text style={styles.headerIcon}>◀</Text>
          </TouchableOpacity>
          <View style={styles.headerTitleContainer}>
            <Text style={styles.headerTitle}>My Artwork Gallery</Text>
            <Text style={styles.headerSubtitle}>{filteredArtworks.length} of {artworks.length} Items Listed</Text>
          </View>
          <View style={styles.headerEmpty} />
        </View>
      </SafeAreaView>

      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <TextInput
          style={styles.searchInput}
          placeholder="Search by title, medium..."
          placeholderTextColor={Colors.textMuted}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        {searchQuery !== '' && (
          <TouchableOpacity style={styles.clearBtn} onPress={() => setSearchQuery('')}>
            <Text style={styles.clearBtnText}>✕</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Category Filter Horizontal List */}
      <View style={styles.filterSection}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterScroll}
        >
          {CATEGORIES.map(cat => {
            const isActive = selectedCategory === cat;
            return (
              <TouchableOpacity
                key={cat}
                style={[styles.filterPill, isActive && styles.filterPillActive]}
                onPress={() => setSelectedCategory(cat)}
                activeOpacity={0.8}
              >
                <Text style={[styles.filterPillText, isActive && styles.filterPillTextActive]}>
                  {cat}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Artworks Scrollable Grid */}
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {filteredArtworks.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyIcon}>🎨</Text>
            <Text style={styles.emptyText}>No artworks found matching criteria.</Text>
          </View>
        ) : (
          <View style={styles.gridContainer}>
            {filteredArtworks.map(art => (
              <TouchableOpacity
                key={art.id}
                style={styles.gridCard}
                onPress={() => setSelectedArt(art)}
                activeOpacity={0.9}
              >
                <Image source={{ uri: art.image }} style={styles.gridImage} resizeMode="contain" />
                <View style={styles.gridInfo}>
                  <Text numberOfLines={1} style={styles.gridTitle}>{art.title}</Text>
                  <Text numberOfLines={1} style={styles.gridMedium}>{art.medium}</Text>
                  <Text style={styles.gridPrice}>₹{art.price.toLocaleString('en-IN')}</Text>
                </View>
                <Badge
                  text={art.status}
                  type={art.status === 'live' ? 'success' : art.status === 'draft' ? 'muted' : 'warning'}
                  style={styles.gridBadge}
                />
              </TouchableOpacity>
            ))}
          </View>
        )}
      </ScrollView>

      {/* Premium Detail Modal */}
      <Modal
        visible={selectedArt !== null}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setSelectedArt(null)}
      >
        <View style={styles.modalOverlay}>
          {selectedArt && (
            <SafeAreaView style={styles.modalContent}>
              {/* Modal Header */}
              <View style={styles.modalHeader}>
                <TouchableOpacity style={styles.modalCloseBtn} onPress={() => setSelectedArt(null)}>
                  <Text style={styles.modalCloseText}>✕ Close</Text>
                </TouchableOpacity>
                <Text style={styles.modalHeaderTitle} numberOfLines={1}>Artwork Detail</Text>
                <View style={styles.modalHeaderRight}>
                  <TouchableOpacity style={styles.modalEditBtn} onPress={handleEdit} activeOpacity={0.8}>
                    <Text style={styles.modalEditText}>Edit</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.modalDeleteBtn} onPress={() => handleDelete(selectedArt.id)} activeOpacity={0.8}>
                    <Text style={styles.modalDeleteText}>Delete</Text>
                  </TouchableOpacity>
                </View>
              </View>

              <ScrollView showsVerticalScrollIndicator={false}>
                <Image source={{ uri: selectedArt.image }} style={styles.modalImage} resizeMode="contain" />
                
                <View style={styles.modalDetails}>
                  <View style={styles.modalTitleRow}>
                    <Text style={styles.modalTitle}>{selectedArt.title}</Text>
                    <Badge
                      text={selectedArt.status.toUpperCase()}
                      type={selectedArt.status === 'live' ? 'success' : 'warning'}
                      style={styles.modalBadge}
                    />
                  </View>

                  <Text style={styles.modalPrice}>₹{selectedArt.price.toLocaleString('en-IN')}</Text>
                  
                  {/* Metadata Table */}
                  <View style={styles.metaTable}>
                    <View style={styles.metaRow}>
                      <Text style={styles.metaLabel}>Artist</Text>
                      <Text style={styles.metaValue}>{selectedArt.artistName}</Text>
                    </View>
                    <View style={styles.metaRow}>
                      <Text style={styles.metaLabel}>Category</Text>
                      <Text style={styles.metaValue}>{selectedArt.category}</Text>
                    </View>
                    <View style={styles.metaRow}>
                      <Text style={styles.metaLabel}>Medium</Text>
                      <Text style={styles.metaValue}>{selectedArt.medium}</Text>
                    </View>
                    <View style={styles.metaRow}>
                      <Text style={styles.metaLabel}>Dimensions</Text>
                      <Text style={styles.metaValue}>{selectedArt.dimensions}</Text>
                    </View>
                    <View style={styles.metaRow}>
                      <Text style={styles.metaLabel}>Authenticity</Text>
                      <Text style={[styles.metaValue, { color: Colors.success, fontWeight: 'bold' }]}>
                        {selectedArt.authentic ? '✓ KalaSetu Certified' : 'Standard'}
                      </Text>
                    </View>
                    <View style={styles.metaRow}>
                      <Text style={styles.metaLabel}>Availability</Text>
                      <Text style={styles.metaValue}>{selectedArt.inStock ? 'In Stock' : 'Sold Out / Draft'}</Text>
                    </View>
                  </View>

                  <Text style={styles.descriptionHeading}>Description</Text>
                  <Text style={styles.modalDescription}>{selectedArt.description}</Text>

                  {/* Certified Seal Info */}
                  <View style={styles.certCard}>
                    <Text style={styles.certTitle}>🛡️ KalaSetu Authenticity Transcript</Text>
                    <Text style={styles.certText}>
                      This artwork is verified and certified by our quality assurance specialists. The physical item has a signed certificate attached corresponding to listing ID {selectedArt.id}.
                    </Text>
                  </View>
                </View>
              </ScrollView>
            </SafeAreaView>
          )}
        </View>
      </Modal>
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
  headerIcon: {
    fontSize: 16,
    color: Colors.secondary,
  },
  headerTitleContainer: {
    alignItems: 'center',
  },
  headerTitle: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.h3,
    fontWeight: Typography.weights.bold,
    color: Colors.secondary,
  },
  headerSubtitle: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.caption + 1,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  headerEmpty: {
    width: 36,
  },
  searchContainer: {
    flexDirection: 'row',
    backgroundColor: Colors.white,
    marginHorizontal: Spacing.xl,
    marginTop: Spacing.md,
    marginBottom: Spacing.xs,
    borderRadius: Spacing.borderRadiusMd,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.md,
    height: 44,
    alignItems: 'center',
  },
  searchInput: {
    flex: 1,
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.body,
    color: Colors.textPrimary,
  },
  clearBtn: {
    padding: Spacing.xs,
  },
  clearBtnText: {
    fontSize: 14,
    color: Colors.textMuted,
  },
  filterSection: {
    backgroundColor: Colors.background,
    paddingVertical: Spacing.md,
  },
  filterScroll: {
    paddingHorizontal: Spacing.xl,
  },
  filterPill: {
    paddingHorizontal: Spacing.md + 2,
    paddingVertical: Spacing.xs + 2,
    backgroundColor: Colors.white,
    borderRadius: Spacing.borderRadiusRound,
    marginRight: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  filterPillActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  filterPillText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    color: Colors.textSecondary,
    fontWeight: Typography.weights.medium,
  },
  filterPillTextActive: {
    color: Colors.white,
    fontWeight: Typography.weights.bold,
  },
  scrollContent: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.xxl,
  },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  gridCard: {
    width: '48%',
    backgroundColor: Colors.white,
    borderRadius: Spacing.borderRadiusLg,
    marginBottom: Spacing.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: Colors.cardShadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.02,
    shadowRadius: 8,
    elevation: 2,
  },
  gridImage: {
    width: '100%',
    height: 140,
    backgroundColor: Colors.inputBg,
  },
  gridInfo: {
    padding: Spacing.md,
  },
  gridTitle: {
    fontFamily: Typography.families.serif,
    fontSize: Typography.sizes.bodySm + 1,
    fontWeight: Typography.weights.bold,
    color: Colors.secondary,
    marginBottom: 2,
  },
  gridMedium: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.caption + 1,
    color: Colors.textSecondary,
    marginBottom: Spacing.xs,
  },
  gridPrice: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.body,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  gridBadge: {
    position: 'absolute',
    top: Spacing.sm,
    left: Spacing.sm,
    paddingHorizontal: Spacing.xs * 1.5,
    paddingVertical: 2,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 80,
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: Spacing.md,
  },
  emptyText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.body,
    color: Colors.textSecondary,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    height: '90%',
    backgroundColor: Colors.background,
    borderTopLeftRadius: Spacing.borderRadiusLg * 1.5,
    borderTopRightRadius: Spacing.borderRadiusLg * 1.5,
    overflow: 'hidden',
  },
  modalHeader: {
    height: 56,
    backgroundColor: Colors.white,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.xl,
    borderBottomWidth: 1,
    borderColor: Colors.border,
  },
  modalCloseBtn: {
    paddingVertical: Spacing.xs,
  },
  modalCloseText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.body,
    color: Colors.textSecondary,
    fontWeight: Typography.weights.medium,
  },
  modalHeaderTitle: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.h3,
    fontWeight: Typography.weights.bold,
    color: Colors.secondary,
    maxWidth: '40%',
  },
  modalHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  modalEditBtn: {
    paddingVertical: Spacing.xs,
    paddingHorizontal: Spacing.md,
    marginRight: Spacing.xs,
  },
  modalEditText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.body,
    color: Colors.primary,
    fontWeight: Typography.weights.bold,
  },
  modalDeleteBtn: {
    paddingVertical: Spacing.xs,
    paddingHorizontal: Spacing.xs,
  },
  modalDeleteText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.body,
    color: Colors.danger,
    fontWeight: Typography.weights.bold,
  },
  modalImage: {
    width: '100%',
    height: 280,
    backgroundColor: Colors.inputBg,
  },
  modalDetails: {
    padding: Spacing.xl,
  },
  modalTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.xs,
  },
  modalTitle: {
    fontFamily: Typography.families.serif,
    fontSize: Typography.sizes.h2,
    fontWeight: Typography.weights.bold,
    color: Colors.secondary,
    flex: 0.8,
  },
  modalBadge: {
    paddingVertical: 4,
    paddingHorizontal: Spacing.md,
  },
  modalPrice: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.h1,
    fontWeight: Typography.weights.bold,
    color: Colors.primary,
    marginBottom: Spacing.lg,
  },
  metaTable: {
    backgroundColor: Colors.white,
    borderRadius: Spacing.borderRadiusLg,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    marginBottom: Spacing.lg,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: '#F5F2EC',
  },
  metaLabel: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm + 1,
    color: Colors.textSecondary,
  },
  metaValue: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm + 1,
    fontWeight: Typography.weights.semibold,
    color: Colors.textPrimary,
  },
  descriptionHeading: {
    fontFamily: Typography.families.serif,
    fontSize: Typography.sizes.h3,
    fontWeight: Typography.weights.bold,
    color: Colors.secondary,
    marginBottom: Spacing.sm,
    marginTop: Spacing.md,
  },
  modalDescription: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.body,
    color: Colors.textSecondary,
    lineHeight: Typography.lineHeights.body,
    marginBottom: Spacing.xl,
  },
  certCard: {
    backgroundColor: '#EEF6F2',
    borderColor: '#C8E6D5',
    borderWidth: 1,
    borderRadius: Spacing.borderRadiusMd,
    padding: Spacing.lg,
    marginBottom: Spacing.xxl,
  },
  certTitle: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm + 1,
    fontWeight: Typography.weights.bold,
    color: Colors.success,
    marginBottom: Spacing.xs,
  },
  certText: {
    fontFamily: Typography.families.sans,
    fontSize: Typography.sizes.bodySm,
    color: Colors.success,
    lineHeight: 18,
  }
});
