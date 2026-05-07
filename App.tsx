import React, {memo, useCallback, useMemo, useRef, useState} from 'react';
import {
  Pressable,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

type BenchmarkMode = 'baseline' | 'memoized';

type CatalogItem = {
  id: number;
  name: string;
  category: string;
  price: number;
  stock: number;
  rating: number;
};

type ItemInsights = {
  checksum: number;
  workload: number;
  label: string;
};

const CATEGORIES = ['Grocery', 'Electronics', 'Home', 'Sports'] as const;
const CATALOG_SIZE = 100;
const LIST_WORKLOAD = 1600;

function createCatalog(): CatalogItem[] {
  return Array.from({length: CATALOG_SIZE}, (_, index) => {
    const id = index + 1;

    return {
      id,
      name: `Item ${id.toString().padStart(3, '0')}`,
      category: CATEGORIES[index % CATEGORIES.length],
      price: 24 + ((index * 17) % 261),
      stock: 6 + ((index * 7) % 24),
      rating: 3 + (index % 3),
    };
  });
}

function formatCurrency(value: number): string {
  return `$${value.toFixed(0)}`;
}

function buildItemInsights(item: CatalogItem, isInCart: boolean): ItemInsights {
  let checksum =
    item.id * 17 + item.price * 11 + item.rating * 23 + (isInCart ? 71 : 19);
  let workload = 0;

  for (let index = 0; index < LIST_WORKLOAD; index += 1) {
    const spin = (checksum + index * item.stock + (isInCart ? 13 : 7)) % 97;
    workload += spin;
    checksum = (checksum * 31 + spin + item.rating) % 1000003;
  }

  return {
    checksum,
    workload,
    label: isInCart ? 'Di keranjang' : 'Siap tambahkan',
  };
}

type CatalogItemCardProps = {
  item: CatalogItem;
  isInCart: boolean;
  onToggleCart: (id: number) => void;
};

type ItemCardContentProps = {
  item: CatalogItem;
  isInCart: boolean;
  onToggleCart: (id: number) => void;
  insights: ItemInsights;
  renderCount: number;
};

function ItemCardContent({
  item,
  isInCart,
  onToggleCart,
  insights,
  renderCount,
}: ItemCardContentProps): React.JSX.Element {
  return (
    <View style={styles.itemCard} testID={`item-${item.id}`}>
      <View style={styles.itemHeader}>
        <View style={styles.itemTitleBlock}>
          <Text style={styles.itemName}>{item.name}</Text>
          <Text style={styles.itemMeta}>
            {item.category} - {formatCurrency(item.price)} - Stok {item.stock}
          </Text>
        </View>
        <View
          style={[
            styles.statusPill,
            isInCart ? styles.statusPillActive : styles.statusPillIdle,
          ]}>
          <Text style={styles.statusPillText} testID={`item-${item.id}-status`}>
            {insights.label}
          </Text>
        </View>
      </View>

      <Text style={styles.insightLine}>Rating signal: {item.rating}/5</Text>
      <Text style={styles.insightLine}>Checksum: {insights.checksum}</Text>
      <Text style={styles.insightLine}>Workload score: {insights.workload}</Text>
      <Text style={styles.insightLine} testID={`item-${item.id}-renders`}>
        Renders: {renderCount}
      </Text>

      <Pressable
        accessibilityRole="button"
        onPress={() => onToggleCart(item.id)}
        style={({pressed}) => [
          styles.itemButton,
          isInCart ? styles.itemButtonActive : styles.itemButtonIdle,
          pressed && styles.itemButtonPressed,
        ]}
        testID={`item-${item.id}-toggle`}>
        <Text style={styles.itemButtonText}>
          {isInCart ? 'Hapus dari keranjang' : 'Tambah ke keranjang'}
        </Text>
      </Pressable>
    </View>
  );
}

function BaselineCatalogItemCard({
  item,
  isInCart,
  onToggleCart,
}: CatalogItemCardProps): React.JSX.Element {
  const renderCountRef = useRef(0);
  renderCountRef.current += 1;

  const insights = buildItemInsights(item, isInCart);

  return (
    <ItemCardContent
      item={item}
      isInCart={isInCart}
      onToggleCart={onToggleCart}
      insights={insights}
      renderCount={renderCountRef.current}
    />
  );
}

const MemoizedCatalogItemCard = memo(function MemoizedCatalogItemCard({
  item,
  isInCart,
  onToggleCart,
}: CatalogItemCardProps): React.JSX.Element {
  const renderCountRef = useRef(0);
  renderCountRef.current += 1;

  const insights = useMemo(
    () => buildItemInsights(item, isInCart),
    [item, isInCart],
  );

  return (
    <ItemCardContent
      item={item}
      isInCart={isInCart}
      onToggleCart={onToggleCart}
      insights={insights}
      renderCount={renderCountRef.current}
    />
  );
});

function App(): React.JSX.Element {
  const [mode, setMode] = useState<BenchmarkMode>('baseline');
  const [cartIds, setCartIds] = useState<Set<number>>(() => new Set());
  const [showCatalog, setShowCatalog] = useState(true);
  const [searchText, setSearchText] = useState('');
  const [parentTick, setParentTick] = useState(0);

  const catalog = useMemo(() => createCatalog(), []);
  const parentRenderCountRef = useRef(0);
  parentRenderCountRef.current += 1;

  const visibleCatalog = useMemo(() => {
    const query = searchText.trim().toLowerCase();

    if (!query) {
      return catalog;
    }

    return catalog.filter(item => {
      return (
        item.name.toLowerCase().includes(query) ||
        item.category.toLowerCase().includes(query)
      );
    });
  }, [catalog, searchText]);

  const cartCount = cartIds.size;
  const activeItemCount = visibleCatalog.filter(item => cartIds.has(item.id)).length;

  const toggleCart = useCallback((id: number) => {
    setCartIds(current => {
      const next = new Set(current);

      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }

      return next;
    });
  }, []);

  const resetLab = useCallback(() => {
    setMode('baseline');
    setCartIds(new Set());
    setShowCatalog(true);
    setSearchText('');
    setParentTick(0);
  }, []);

  const CatalogCard = mode === 'memoized' ? MemoizedCatalogItemCard : BaselineCatalogItemCard;

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" backgroundColor={styles.safeArea.backgroundColor} />
      <ScrollView contentInsetAdjustmentBehavior="automatic" style={styles.safeArea}>
        <View style={styles.screen} testID="memoization-lab">
          <View style={styles.heroCard}>
            <Text style={styles.kicker}>Lab Penelitian</Text>
            <Text style={styles.heroTitle}>Benchmark Dampak Memoization</Text>
            <Text style={styles.heroBody}>
              Bandingkan baseline rendering melawan useMemo dan memo sambil Anda memprofilkan dengan React Native DevTools dan memeriksa perilaku memori dalam Flipper LeakCanary.
            </Text>

            <View style={styles.metricsRow}>
              <Metric label="Render Induk" value={parentRenderCountRef.current} />
              <Metric label="Tik Stimulus" value={parentTick} />
              <Metric label="Item Terlihat" value={visibleCatalog.length} />
              <Metric label="Item Keranjang" value={cartCount} />
              <Metric label="Dipasang" value={showCatalog ? 'Ya' : 'Tidak'} />
            </View>
          </View>

          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Kontrol Profiling</Text>
            <Text style={styles.sectionBody}>
              Gunakan mode baseline untuk membuat rerenders tambahan, kemudian beralih ke mode memoized dan ulangi tindakan yang sama. Jumlah render item harus stabil untuk baris yang tidak berubah.
            </Text>

            <View style={styles.buttonRow}>
              <Pressable
                accessibilityRole="button"
                onPress={() => setMode('baseline')}
                style={({pressed}) => [
                  styles.modeButton,
                  mode === 'baseline' ? styles.modeButtonActive : styles.modeButtonIdle,
                  pressed && styles.itemButtonPressed,
                ]}
                testID="mode-baseline">
                <Text style={styles.modeButtonText}>Baseline</Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                onPress={() => setMode('memoized')}
                style={({pressed}) => [
                  styles.modeButton,
                  mode === 'memoized' ? styles.modeButtonActive : styles.modeButtonIdle,
                  pressed && styles.itemButtonPressed,
                ]}
                testID="mode-memoized">
                <Text style={styles.modeButtonText}>Memoized</Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                onPress={() => setParentTick(value => value + 1)}
                style={({pressed}) => [
                  styles.actionButton,
                  styles.actionButtonSecondary,
                  pressed && styles.itemButtonPressed,
                ]}
                testID="trigger-parent-rerender">
                <Text style={styles.actionButtonText}>Trigger parent rerender</Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setShowCatalog(current => !current);
                }}
                style={({pressed}) => [
                  styles.actionButton,
                  styles.actionButtonSecondary,
                  pressed && styles.itemButtonPressed,
                ]}
                testID="toggle-catalog">
                <Text style={styles.actionButtonText}>
                  {showCatalog ? 'Sembunyikan katalog' : 'Tampilkan katalog'}
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                onPress={resetLab}
                style={({pressed}) => [
                  styles.actionButton,
                  styles.actionButtonDanger,
                  pressed && styles.itemButtonPressed,
                ]}
                testID="reset-lab">
                <Text style={styles.actionButtonText}>Atur Ulang Lab</Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Filter katalog</Text>
            <Text style={styles.sectionBody}>
              Penyaringan membuat daftar tetap 100 items atau lebih sedikit sambil masih memungkinkan Anda melakukan latihan rerenders, memoized derivations, dan list teardown untuk pemeriksaan kebocoran.
            </Text>
            <TextInput
              autoCapitalize="none"
              autoCorrect={false}
              onChangeText={setSearchText}
              placeholder="Cari nama atau kategori item"
              placeholderTextColor="#7c8ca3"
              style={styles.searchInput}
              testID="catalog-search"
              value={searchText}
            />
            <Text style={styles.filterHint}>
              Menampilkan {visibleCatalog.length} dari {CATALOG_SIZE} item. Baris di keranjang dalam hasil yang disaring: {activeItemCount}.
            </Text>
          </View>

          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Jalur validasi LeakCanary</Text>
            <Text style={styles.sectionBody}>
              Nyalakan dan matikan katalog beberapa kali, kemudian periksa timeline memori dalam Flipper LeakCanary. Jika baris atau derived objects dipertahankan setelah unmount, kebocoran akan lebih mudah diketahui.
            </Text>
            <Text style={styles.filterHint}>
              Lakukan penelitian memoization Anda secara alami. Jika ada kebocoran memori nyata terjadi (misalnya, dari improper cleanup), LeakCanary akan mendeteksi dan memberitahu Anda.
            </Text>
          </View>

          {showCatalog ? (
            <View style={styles.catalogList}>
              {visibleCatalog.map(item => (
                <CatalogCard
                  key={item.id}
                  item={item}
                  isInCart={cartIds.has(item.id)}
                  onToggleCart={toggleCart}
                />
              ))}
            </View>
          ) : (
            <View style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>Katalog Disembunyikan</Text>
              <Text style={styles.sectionBody}>
                Nyalakan daftar kembali untuk melanjutkan profiling baris item dan memaksa siklus pemasangan lain untuk pemeriksaan kebocoran memori.
              </Text>
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Metric({label, value}: {label: string; value: number | string}): React.JSX.Element {
  return (
    <View style={styles.metricCard}>
      <Text style={styles.metricValue}>{value}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#07111f',
  },
  screen: {
    padding: 16,
    paddingBottom: 32,
    gap: 14,
  },
  heroCard: {
    backgroundColor: '#0f1b2d',
    borderColor: '#22344d',
    borderRadius: 24,
    borderWidth: 1,
    padding: 20,
  },
  kicker: {
    color: '#88d7ff',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.2,
    marginBottom: 8,
    textTransform: 'uppercase',
  },
  heroTitle: {
    color: '#f5f7fb',
    fontSize: 30,
    fontWeight: '800',
    lineHeight: 36,
    marginBottom: 10,
  },
  heroBody: {
    color: '#c8d2e3',
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 16,
  },
  metricsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginHorizontal: -6,
    marginTop: 4,
  },
  metricCard: {
    backgroundColor: '#102438',
    borderColor: '#22344d',
    borderRadius: 16,
    borderWidth: 1,
    flexBasis: '48%',
    marginBottom: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  metricValue: {
    color: '#ffffff',
    fontSize: 22,
    fontWeight: '800',
    marginBottom: 2,
  },
  metricLabel: {
    color: '#9cb0c9',
    fontSize: 12,
    fontWeight: '600',
  },
  sectionCard: {
    backgroundColor: '#0f1b2d',
    borderColor: '#22344d',
    borderRadius: 20,
    borderWidth: 1,
    padding: 18,
  },
  sectionTitle: {
    color: '#f5f7fb',
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 8,
  },
  sectionBody: {
    color: '#c8d2e3',
    fontSize: 14,
    lineHeight: 21,
    marginBottom: 14,
  },
  buttonRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  modeButton: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  modeButtonActive: {
    backgroundColor: '#4fd1a5',
    borderColor: '#4fd1a5',
  },
  modeButtonIdle: {
    backgroundColor: '#13243b',
    borderColor: '#294561',
  },
  modeButtonText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
  },
  actionButton: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  actionButtonSecondary: {
    backgroundColor: '#13243b',
    borderColor: '#294561',
  },
  actionButtonDanger: {
    backgroundColor: '#341b23',
    borderColor: '#653243',
  },
  actionButtonText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
  },
  searchInput: {
    backgroundColor: '#08131f',
    borderColor: '#294561',
    borderRadius: 16,
    borderWidth: 1,
    color: '#f5f7fb',
    fontSize: 15,
    marginBottom: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  filterHint: {
    color: '#8ea3be',
    fontSize: 12,
    fontWeight: '600',
  },
  catalogList: {
    gap: 12,
  },
  itemCard: {
    backgroundColor: '#0f1b2d',
    borderColor: '#22344d',
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
  },
  itemHeader: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  itemTitleBlock: {
    flex: 1,
    paddingRight: 12,
  },
  itemName: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 3,
  },
  itemMeta: {
    color: '#9cb0c9',
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 18,
  },
  statusPill: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  statusPillActive: {
    backgroundColor: '#102b23',
    borderColor: '#4fd1a5',
  },
  statusPillIdle: {
    backgroundColor: '#102438',
    borderColor: '#294561',
  },
  statusPillText: {
    color: '#f5f7fb',
    fontSize: 11,
    fontWeight: '800',
  },
  insightLine: {
    color: '#c8d2e3',
    fontSize: 13,
    lineHeight: 20,
    marginBottom: 4,
  },
  itemButton: {
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    marginTop: 12,
    paddingVertical: 12,
  },
  itemButtonIdle: {
    backgroundColor: '#13243b',
    borderColor: '#294561',
  },
  itemButtonActive: {
    backgroundColor: '#102b23',
    borderColor: '#4fd1a5',
  },
  itemButtonPressed: {
    opacity: 0.82,
    transform: [{scale: 0.99}],
  },
  itemButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '800',
  },
});

export default App;
