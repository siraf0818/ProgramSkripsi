import React, {memo, useCallback, useMemo, useRef, useState} from 'react';
import {
  NativeModules,
  Pressable,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
  Platform,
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

type LeakHandle = {
  id: number;
  intervalId: ReturnType<typeof setInterval>;
  retainedPayloads: string[][];
};

const CATEGORIES = ['Grocery', 'Electronics', 'Home', 'Sports'] as const;
const CATALOG_SIZE = 100;
const LIST_WORKLOAD = 1600;
const LEAK_BATCH_SIZE = 500;
const LEAK_STRING_SIZE = 2048;
const LEAK_INTERVAL_MS = 1000;

const NativeLeakController = NativeModules.NativeLeakController as
  | undefined
  | {
      startLeakMode: () => void;
      addLeakBurst: () => void;
      stopLeakMode: () => void;
      leakActivityAndFinish: () => void;
    };

const DEBUG_LEAK_HANDLES: LeakHandle[] = [];
let leakHandleSequence = 0;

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
    label: isInCart ? 'In cart' : 'Ready to add',
  };
}

function createLeakPayload(batchId: number, burstId: number): string[] {
  return Array.from({length: LEAK_BATCH_SIZE}, (_, index) => {
    return `leak-${batchId}-${burstId}-${index}-${'x'.repeat(LEAK_STRING_SIZE)}`;
  });
}

function startDebugLeakMode(): number {
  const id = ++leakHandleSequence;
  const retainedPayloads: string[][] = [createLeakPayload(id, 0)];

  const intervalId = setInterval(() => {
    retainedPayloads.push(createLeakPayload(id, retainedPayloads.length));
  }, LEAK_INTERVAL_MS);

  DEBUG_LEAK_HANDLES.push({id, intervalId, retainedPayloads});
  return id;
}

function stopDebugLeakMode(): void {
  while (DEBUG_LEAK_HANDLES.length > 0) {
    const handle = DEBUG_LEAK_HANDLES.pop();
    if (handle) {
      clearInterval(handle.intervalId);
      handle.retainedPayloads.length = 0;
    }
  }
}

function getDebugLeakBatchCount(): number {
  return DEBUG_LEAK_HANDLES.reduce((total, handle) => {
    return total + handle.retainedPayloads.length;
  }, 0);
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
            {item.category} - {formatCurrency(item.price)} - Stock {item.stock}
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
          {isInCart ? 'Remove from cart' : 'Add to cart'}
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
  const [leakModeEnabled, setLeakModeEnabled] = useState(false);
  const [leakGeneration, setLeakGeneration] = useState(0);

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
    stopDebugLeakMode();
    setLeakModeEnabled(false);
    setLeakGeneration(0);
  }, []);

  const toggleLeakMode = useCallback(() => {
    if (Platform.OS !== 'android' || !NativeLeakController) {
      startDebugLeakMode();
      setLeakGeneration(value => value + 1);
      return;
    }

    setLeakModeEnabled(current => {
      const next = !current;

      if (next) {
        NativeLeakController.startLeakMode();
        startDebugLeakMode();
      } else {
        NativeLeakController.stopLeakMode();
        stopDebugLeakMode();
      }

      return next;
    });
    setLeakGeneration(value => value + 1);
  }, []);

  const leakBatchCount = getDebugLeakBatchCount();

  const CatalogCard = mode === 'memoized' ? MemoizedCatalogItemCard : BaselineCatalogItemCard;

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" backgroundColor={styles.safeArea.backgroundColor} />
      <ScrollView contentInsetAdjustmentBehavior="automatic" style={styles.safeArea}>
        <View style={styles.screen} testID="memoization-lab">
          <View style={styles.heroCard}>
            <Text style={styles.kicker}>Research lab</Text>
            <Text style={styles.heroTitle}>Memoization impact benchmark</Text>
            <Text style={styles.heroBody}>
              Compare baseline rendering against useMemo and memo while you profile with React Native DevTools and inspect memory behavior in Flipper LeakCanary.
            </Text>

            <View style={styles.metricsRow}>
              <Metric label="Parent renders" value={parentRenderCountRef.current} />
              <Metric label="Stimulus ticks" value={parentTick} />
              <Metric label="Leak batches" value={leakBatchCount} />
              <Metric label="Visible items" value={visibleCatalog.length} />
              <Metric label="Cart items" value={cartCount} />
              <Metric label="Mounted" value={showCatalog ? 'Yes' : 'No'} />
            </View>
          </View>

          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Profiling controls</Text>
            <Text style={styles.sectionBody}>
              Use the baseline mode to create extra rerenders, then switch to memoized mode and repeat the same actions. The item render counts should stabilize for unchanged rows.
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
                onPress={() => setShowCatalog(current => !current)}
                style={({pressed}) => [
                  styles.actionButton,
                  styles.actionButtonSecondary,
                  pressed && styles.itemButtonPressed,
                ]}
                testID="toggle-catalog">
                <Text style={styles.actionButtonText}>
                  {showCatalog ? 'Hide catalog' : 'Show catalog'}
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
                <Text style={styles.actionButtonText}>Reset lab</Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Filter the catalog</Text>
            <Text style={styles.sectionBody}>
              Filtering keeps the list at 100 items or fewer while still letting you exercise rerenders, memoized derivations, and list teardown for leak checks.
            </Text>
            <TextInput
              autoCapitalize="none"
              autoCorrect={false}
              onChangeText={setSearchText}
              placeholder="Search item name or category"
              placeholderTextColor="#7c8ca3"
              style={styles.searchInput}
              testID="catalog-search"
              value={searchText}
            />
            <Text style={styles.filterHint}>
              Showing {visibleCatalog.length} of {CATALOG_SIZE} items. Carted rows in the filtered result: {activeItemCount}.
            </Text>
          </View>

          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>LeakCanary validation path</Text>
            <Text style={styles.sectionBody}>
              Toggle the catalog off and on several times, then inspect the memory timeline in Flipper LeakCanary. If rows or derived objects are retained after unmount, the leak will be easier to spot.
            </Text>
          </View>

          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Intentional leak mode</Text>
            <Text style={styles.sectionBody}>
              This debug-only switch intentionally retains growing JS payloads so you can reproduce a leak path and watch the heap grow in Flipper or React Native DevTools. Turn it on, wait a few seconds, then inspect memory. Turn it off to release the retained references.
            </Text>
            <Text style={styles.filterHint}>
              Leak mode is {leakModeEnabled ? 'ON' : 'OFF'}; generation {leakGeneration}.
            </Text>

            <View style={styles.buttonRow}>
              <Pressable
                accessibilityRole="button"
                onPress={toggleLeakMode}
                style={({pressed}) => [
                  styles.actionButton,
                  leakModeEnabled ? styles.actionButtonDanger : styles.actionButtonSecondary,
                  pressed && styles.itemButtonPressed,
                ]}
                testID="toggle-leak-mode">
                <Text style={styles.actionButtonText}>
                  {leakModeEnabled ? 'Stop leak mode' : 'Start leak mode'}
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  if (Platform.OS === 'android' && NativeLeakController) {
                    NativeLeakController.addLeakBurst();
                  }
                  startDebugLeakMode();
                  setLeakModeEnabled(true);
                  setLeakGeneration(value => value + 1);
                }}
                style={({pressed}) => [
                  styles.actionButton,
                  styles.actionButtonSecondary,
                  pressed && styles.itemButtonPressed,
                ]}
                testID="leak-burst">
                <Text style={styles.actionButtonText}>Add leak burst</Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  if (Platform.OS === 'android' && NativeLeakController) {
                    NativeLeakController.leakActivityAndFinish();
                  }
                }}
                style={({pressed}) => [
                  styles.actionButton,
                  styles.actionButtonDanger,
                  pressed && styles.itemButtonPressed,
                ]}
                testID="trigger-native-activity-leak">
                <Text style={styles.actionButtonText}>Leak current Activity</Text>
              </Pressable>
            </View>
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
              <Text style={styles.sectionTitle}>Catalog hidden</Text>
              <Text style={styles.sectionBody}>
                Turn the list back on to continue profiling the item rows and to force another mount cycle for memory leak inspection.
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
