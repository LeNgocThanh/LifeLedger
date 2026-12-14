import { StatusBar } from 'expo-status-bar';
import { ASSET_TYPES } from '@qlts/domain';
import { SafeAreaView, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

export default function App() {
  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.header}>
          <View>
            <Text style={styles.eyebrow}>NHÀ CỦA TÔI</Text>
            <Text style={styles.title}>Tài sản</Text>
          </View>
          <TouchableOpacity accessibilityRole="button" style={styles.addButton}>
            <Text style={styles.addButtonText}>＋</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.valueCard}>
          <Text style={styles.valueLabel}>Tổng giá mua</Text>
          <Text style={styles.value}>645.400.000 ₫</Text>
          <Text style={styles.valueMeta}>3 tài sản đã có thông tin giá</Text>
        </View>

        <Text style={styles.sectionLabel}>NHÓM TÀI SẢN</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categories}>
          {ASSET_TYPES.slice(0, 5).map((type, index) => (
            <TouchableOpacity
              accessibilityRole="button"
              key={type}
              style={[styles.category, index === 0 && styles.categoryActive]}
            >
              <Text style={[styles.categoryText, index === 0 && styles.categoryTextActive]}>
                {type}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Cập nhật gần đây</Text>
          <Text style={styles.link}>Xem tất cả</Text>
        </View>

        <View style={styles.assetCard}>
          <View style={styles.assetBadge}><Text style={styles.assetBadgeText}>X</Text></View>
          <View style={styles.assetContent}>
            <Text style={styles.assetName}>Honda City</Text>
            <Text style={styles.assetMeta}>Xe cộ · Nhà</Text>
            <Text style={styles.activeStatus}>Đang sử dụng</Text>
          </View>
          <Text style={styles.more}>•••</Text>
        </View>

        <View style={styles.assetCard}>
          <View style={styles.assetBadge}><Text style={styles.assetBadgeText}>Đ</Text></View>
          <View style={styles.assetContent}>
            <Text style={styles.assetName}>MacBook Pro 14&quot;</Text>
            <Text style={styles.assetMeta}>Đồ điện tử · Phòng làm việc</Text>
            <Text style={styles.activeStatus}>Đang sử dụng</Text>
          </View>
          <Text style={styles.more}>•••</Text>
        </View>
      </ScrollView>

      <View style={styles.bottomNav}>
        <Text style={styles.bottomNavActive}>Tổng quan</Text>
        <Text style={styles.bottomNavItem}>Tài sản</Text>
        <TouchableOpacity accessibilityLabel="Thêm tài sản" style={styles.floatingButton}>
          <Text style={styles.floatingButtonText}>＋</Text>
        </TouchableOpacity>
        <Text style={styles.bottomNavItem}>Không gian</Text>
        <Text style={styles.bottomNavItem}>Khác</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#f3f6f4',
  },
  container: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 110,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  eyebrow: {
    color: '#6f7974',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  title: {
    marginTop: 5,
    color: '#18231f',
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -1,
  },
  addButton: {
    width: 46,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    backgroundColor: '#0f684d',
  },
  addButtonText: {
    color: '#ffffff',
    fontSize: 24,
    lineHeight: 27,
  },
  valueCard: {
    padding: 22,
    marginBottom: 30,
    borderRadius: 20,
    backgroundColor: '#123c31',
  },
  valueLabel: {
    color: '#b8cec5',
    fontSize: 15,
    fontWeight: '700',
  },
  value: {
    marginTop: 14,
    color: '#ffffff',
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -1,
  },
  valueMeta: {
    marginTop: 12,
    color: '#b8cec5',
    fontSize: 13,
  },
  sectionLabel: {
    marginBottom: 12,
    color: '#6f7974',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.1,
  },
  categories: {
    flexGrow: 0,
    marginHorizontal: -20,
    paddingHorizontal: 20,
    marginBottom: 30,
  },
  category: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#dfe5e1',
    borderRadius: 999,
    backgroundColor: '#ffffff',
  },
  categoryActive: {
    borderColor: '#0f684d',
    backgroundColor: '#0f684d',
  },
  categoryText: {
    color: '#53605a',
    fontSize: 14,
    fontWeight: '700',
  },
  categoryTextActive: {
    color: '#ffffff',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  sectionTitle: {
    color: '#18231f',
    fontSize: 21,
    fontWeight: '800',
  },
  link: {
    color: '#0f684d',
    fontSize: 14,
    fontWeight: '800',
  },
  assetCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#dfe5e1',
    borderRadius: 17,
    backgroundColor: '#ffffff',
  },
  assetBadge: {
    width: 46,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 13,
    borderRadius: 13,
    backgroundColor: '#e4f0eb',
  },
  assetBadgeText: {
    color: '#0f684d',
    fontSize: 17,
    fontWeight: '900',
  },
  assetContent: {
    flex: 1,
  },
  assetName: {
    color: '#18231f',
    fontSize: 16,
    fontWeight: '800',
  },
  assetMeta: {
    marginTop: 4,
    color: '#6f7974',
    fontSize: 13,
  },
  activeStatus: {
    alignSelf: 'flex-start',
    paddingHorizontal: 9,
    paddingVertical: 5,
    marginTop: 9,
    color: '#0f684d',
    borderRadius: 999,
    backgroundColor: '#e5f2ed',
    fontSize: 12,
    fontWeight: '800',
    overflow: 'hidden',
  },
  more: {
    padding: 8,
    color: '#6f7974',
    fontSize: 16,
    fontWeight: '900',
  },
  bottomNav: {
    position: 'absolute',
    right: 12,
    bottom: 12,
    left: 12,
    height: 72,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    borderWidth: 1,
    borderColor: '#dfe5e1',
    borderRadius: 20,
    backgroundColor: '#ffffff',
    shadowColor: '#18231f',
    shadowOpacity: 0.14,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  bottomNavItem: {
    width: 65,
    color: '#6f7974',
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'center',
  },
  bottomNavActive: {
    width: 65,
    color: '#0f684d',
    fontSize: 11,
    fontWeight: '800',
    textAlign: 'center',
  },
  floatingButton: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 15,
    backgroundColor: '#0f684d',
  },
  floatingButtonText: {
    color: '#ffffff',
    fontSize: 24,
  },
});
