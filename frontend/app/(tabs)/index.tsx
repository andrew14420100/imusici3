import React, { useEffect, useState, useCallback } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView, 
  RefreshControl,
  ActivityIndicator,
  TouchableOpacity,
  Image
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../src/contexts/AuthContext';
import { statsApi, seedApi, lessonSlotsApi } from '../../src/services/api';
import { AdminStats, LessonSlot, LessonSlotStatus } from '../../src/types';
import { StatCard } from '../../src/components/StatCard';
import { Colors, Typography, Spacing, BorderRadius, Shadows, Layout } from '../../src/theme';
import { router } from 'expo-router';

export default function HomeScreen() {
  const { user } = useAuth();
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [upcomingLessons, setUpcomingLessons] = useState<LessonSlot[]>([]);

  const isAdmin = user?.ruolo === 'amministratore';
  const isTeacher = user?.ruolo === 'insegnante';
  const isStudent = user?.ruolo === 'allievo';

  const fetchStats = async () => {
    if (isAdmin) {
      try {
        const data = await statsApi.getAdminStats();
        setStats(data);
      } catch (error) {
        console.error('Error fetching stats:', error);
      } finally {
        setLoading(false);
      }
    } else {
      setLoading(false);
    }
  };

  const fetchUpcomingLessons = async () => {
    if (!isTeacher && !isStudent) return;
    
    try {
      const today = new Date().toISOString().split('T')[0];
      const slots = await lessonSlotsApi.getAll();
      
      // Filter lessons based on user role
      let filteredSlots = slots.filter((slot: LessonSlot) => {
        const slotDate = new Date(slot.data).toISOString().split('T')[0];
        return slotDate >= today;
      });

      if (isTeacher) {
        // Teachers see all their slots (available and booked)
        filteredSlots = filteredSlots
          .filter((slot: LessonSlot) => slot.insegnante_id === user?.id)
          .slice(0, 5); // Show next 5
      } else if (isStudent) {
        // Students only see their booked lessons
        filteredSlots = filteredSlots
          .filter((slot: LessonSlot) => 
            slot.stato === LessonSlotStatus.BOOKED && 
            slot.allievo_id === user?.id
          )
          .slice(0, 5); // Show next 5
      }

      setUpcomingLessons(filteredSlots);
    } catch (error) {
      console.error('Error fetching lessons:', error);
    }
  };

  useEffect(() => {
    fetchStats();
    fetchUpcomingLessons();
  }, []);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchStats();
    await fetchUpcomingLessons();
    setRefreshing(false);
  }, []);

  const handleSeedData = async () => {
    setSeeding(true);
    try {
      await seedApi.seedDatabase();
      await fetchStats();
    } catch (error) {
      console.error('Error seeding:', error);
    } finally {
      setSeeding(false);
    }
  };

  const getUserGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Buongiorno';
    if (hour < 18) return 'Buon pomeriggio';
    return 'Buonasera';
  };

  const getUserDisplayName = () => {
    if (!user) return 'Utente';
    return `${user.nome} ${user.cognome}`;
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header with Gradient */}
      <LinearGradient
        colors={[Colors.primary, Colors.primaryLight]}
        style={styles.headerGradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        <View style={styles.headerContent}>
          <View style={styles.userInfo}>
            <Text style={styles.greeting}>{getUserGreeting()}</Text>
            <Text style={styles.userName}>{getUserDisplayName()}</Text>
            <View style={styles.roleBadge}>
              <Text style={styles.roleText}>
                {isAdmin ? '👑 Amministratore' : isTeacher ? '👨‍🏫 Insegnante' : '🎓 Allievo'}
              </Text>
            </View>
          </View>
          <View style={styles.avatarContainer}>
            <Image 
              source={require('../../assets/logo.png')} 
              style={styles.avatarImage}
              resizeMode="contain"
            />
          </View>
        </View>
      </LinearGradient>

      {/* Content */}
      <ScrollView 
        style={styles.scrollView}
        contentContainerStyle={styles.contentContainer}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />
        }
        showsVerticalScrollIndicator={false}
      >
        {isAdmin && stats && (
          <>
            {/* Quick Stats */}
            <View style={styles.statsGrid}>
              <View style={styles.statCard}>
                <View style={[styles.statIconContainer, { backgroundColor: `${Colors.admin}15` }]}>
                  <Ionicons name="people" size={24} color={Colors.admin} />
                </View>
                <Text style={styles.statValue}>{stats.totale_utenti}</Text>
                <Text style={styles.statLabel}>Utenti Totali</Text>
              </View>

              <View style={styles.statCard}>
                <View style={[styles.statIconContainer, { backgroundColor: `${Colors.teacher}15` }]}>
                  <Ionicons name="school" size={24} color={Colors.teacher} />
                </View>
                <Text style={styles.statValue}>{stats.totale_insegnanti}</Text>
                <Text style={styles.statLabel}>Insegnanti</Text>
              </View>

              <View style={styles.statCard}>
                <View style={[styles.statIconContainer, { backgroundColor: `${Colors.student}15` }]}>
                  <Ionicons name="musical-notes" size={24} color={Colors.student} />
                </View>
                <Text style={styles.statValue}>{stats.totale_allievi}</Text>
                <Text style={styles.statLabel}>Allievi</Text>
              </View>

              <View style={styles.statCard}>
                <View style={[styles.statIconContainer, { backgroundColor: `${Colors.success}15` }]}>
                  <Ionicons name="cash" size={24} color={Colors.success} />
                </View>
                <Text style={styles.statValue}>€{stats.totale_incassi?.toFixed(0) || 0}</Text>
                <Text style={styles.statLabel}>Incassi</Text>
              </View>
            </View>

            {/* Action Cards */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Azioni Rapide</Text>
              
              <TouchableOpacity style={styles.actionCard} activeOpacity={0.8}>
                <View style={[styles.actionIconContainer, { backgroundColor: `${Colors.primary}15` }]}>
                  <Ionicons name="person-add" size={28} color={Colors.primary} />
                </View>
                <View style={styles.actionContent}>
                  <Text style={styles.actionTitle}>Nuovo Utente</Text>
                  <Text style={styles.actionDesc}>Aggiungi allievo o insegnante</Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color={Colors.textSecondary} />
              </TouchableOpacity>

              <TouchableOpacity style={styles.actionCard} activeOpacity={0.8}>
                <View style={[styles.actionIconContainer, { backgroundColor: `${Colors.accent}15` }]}>
                  <Ionicons name="calendar" size={28} color={Colors.accent} />
                </View>
                <View style={styles.actionContent}>
                  <Text style={styles.actionTitle}>Registro Presenze</Text>
                  <Text style={styles.actionDesc}>Gestisci lezioni e presenze</Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color={Colors.textSecondary} />
              </TouchableOpacity>

              <TouchableOpacity 
                style={[styles.actionCard, styles.seedCard]}
                onPress={handleSeedData}
                disabled={seeding}
                activeOpacity={0.8}
              >
                <View style={[styles.actionIconContainer, { backgroundColor: `${Colors.success}15` }]}>
                  <Ionicons name="refresh" size={28} color={Colors.success} />
                </View>
                <View style={styles.actionContent}>
                  <Text style={styles.actionTitle}>Popola Database</Text>
                  <Text style={styles.actionDesc}>Genera dati di test</Text>
                </View>
                {seeding ? (
                  <ActivityIndicator color={Colors.success} />
                ) : (
                  <Ionicons name="chevron-forward" size={20} color={Colors.textSecondary} />
                )}
              </TouchableOpacity>
            </View>
          </>
        )}

        {(isTeacher || isStudent) && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              {isTeacher ? 'I Tuoi Prossimi Slot' : 'Le Tue Prossime Lezioni'}
            </Text>
            
            {upcomingLessons.length === 0 ? (
              <View style={styles.emptyCard}>
                <Ionicons name="calendar-outline" size={48} color={Colors.textTertiary} />
                <Text style={styles.emptyTitle}>
                  {isTeacher ? 'Nessuno slot in programma' : 'Nessuna lezione prenotata'}
                </Text>
                <Text style={styles.emptyText}>
                  {isTeacher 
                    ? 'Gli slot creati appariranno qui'
                    : 'Prenota una lezione dal calendario'}
                </Text>
                <TouchableOpacity 
                  style={styles.emptyButton}
                  onPress={() => router.push('/(tabs)/calendar')}
                >
                  <Text style={styles.emptyButtonText}>Vai al Calendario</Text>
                </TouchableOpacity>
              </View>
            ) : (
              upcomingLessons.map((lesson) => (
                <TouchableOpacity 
                  key={lesson.id} 
                  style={styles.lessonCard}
                  onPress={() => router.push('/(tabs)/calendar')}
                  activeOpacity={0.7}
                >
                  <View style={styles.lessonLeft}>
                    <View style={styles.lessonDate}>
                      <Text style={styles.lessonDay}>
                        {new Date(lesson.data).getDate()}
                      </Text>
                      <Text style={styles.lessonMonth}>
                        {new Date(lesson.data).toLocaleDateString('it-IT', { month: 'short' }).toUpperCase()}
                      </Text>
                    </View>
                  </View>
                  
                  <View style={styles.lessonInfo}>
                    <Text style={styles.lessonInstrument} numberOfLines={1}>
                      {lesson.strumento}
                    </Text>
                    <Text style={styles.lessonTime}>
                      {new Date(lesson.data).toLocaleTimeString('it-IT', { 
                        hour: '2-digit', 
                        minute: '2-digit' 
                      })} • {lesson.durata} min
                    </Text>
                    {isTeacher && lesson.allievo && (
                      <Text style={styles.lessonStudent}>
                        👤 {lesson.allievo.nome} {lesson.allievo.cognome}
                      </Text>
                    )}
                    {isTeacher && !lesson.allievo_id && (
                      <View style={styles.availableBadge}>
                        <Text style={styles.availableText}>Disponibile</Text>
                      </View>
                    )}
                    {isStudent && lesson.insegnante && (
                      <Text style={styles.lessonTeacher}>
                        🎓 Prof. {lesson.insegnante.nome} {lesson.insegnante.cognome}
                      </Text>
                    )}
                  </View>
                  
                  <Ionicons name="chevron-forward" size={20} color={Colors.textTertiary} />
                </TouchableOpacity>
              ))
            )}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.background,
  },
  
  // Header
  headerGradient: {
    paddingTop: Spacing.xl,
    paddingBottom: Spacing.xxl,
    paddingHorizontal: Spacing.xl,
    ...Shadows.medium,
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  userInfo: {
    flex: 1,
  },
  greeting: {
    fontSize: Typography.fontSize.caption,
    color: 'rgba(255,255,255,0.8)',
    fontWeight: Typography.fontWeight.medium,
  },
  userName: {
    fontSize: Typography.fontSize.h2,
    fontWeight: Typography.fontWeight.bold,
    color: Colors.surface,
    marginTop: Spacing.xs,
  },
  roleBadge: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.full,
    alignSelf: 'flex-start',
    marginTop: Spacing.sm,
  },
  roleText: {
    fontSize: Typography.fontSize.small,
    color: Colors.surface,
    fontWeight: Typography.fontWeight.medium,
  },
  avatarContainer: {
    width: 64,
    height: 64,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
    ...Shadows.large,
  },
  avatarImage: {
    width: 64,
    height: 64,
  },

  // Content
  scrollView: {
    flex: 1,
  },
  contentContainer: {
    padding: Spacing.xl,
  },

  // Stats Grid
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.md,
    marginBottom: Spacing.xl,
  },
  statCard: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    alignItems: 'center',
    ...Shadows.medium,
  },
  statIconContainer: {
    width: 48,
    height: 48,
    borderRadius: BorderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  statValue: {
    fontSize: Typography.fontSize.h1,
    fontWeight: Typography.fontWeight.bold,
    color: Colors.textPrimary,
    marginBottom: Spacing.xs,
  },
  statLabel: {
    fontSize: Typography.fontSize.caption,
    color: Colors.textSecondary,
    textAlign: 'center',
  },

  // Section
  section: {
    marginBottom: Spacing.xl,
  },
  sectionTitle: {
    fontSize: Typography.fontSize.h3,
    fontWeight: Typography.fontWeight.semibold,
    color: Colors.textPrimary,
    marginBottom: Spacing.lg,
  },

  // Action Cards
  actionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    marginBottom: Spacing.md,
    ...Shadows.medium,
  },
  seedCard: {
    borderWidth: 1,
    borderColor: Colors.success,
    borderStyle: 'dashed',
  },
  actionIconContainer: {
    width: 56,
    height: 56,
    borderRadius: BorderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: Spacing.lg,
  },
  actionContent: {
    flex: 1,
  },
  actionTitle: {
    fontSize: Typography.fontSize.body,
    fontWeight: Typography.fontWeight.semibold,
    color: Colors.textPrimary,
    marginBottom: Spacing.xs,
  },
  actionDesc: {
    fontSize: Typography.fontSize.caption,
    color: Colors.textSecondary,
  },

  // Welcome Card
  welcomeCard: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.xl,
    padding: Spacing.xxl,
    alignItems: 'center',
    ...Shadows.large,
  },
  welcomeTitle: {
    fontSize: Typography.fontSize.h2,
    fontWeight: Typography.fontWeight.bold,
    color: Colors.textPrimary,
    marginTop: Spacing.lg,
    marginBottom: Spacing.sm,
  },
  welcomeText: {
    fontSize: Typography.fontSize.body,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: Typography.fontSize.body * 1.5,
  },

  // Lesson Cards
  lessonCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    marginBottom: Spacing.md,
    ...Shadows.medium,
  },
  lessonLeft: {
    marginRight: Spacing.lg,
  },
  lessonDate: {
    width: 56,
    height: 56,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.primary + '15',
    justifyContent: 'center',
    alignItems: 'center',
  },
  lessonDay: {
    fontSize: Typography.fontSize.h2,
    fontWeight: Typography.fontWeight.bold,
    color: Colors.primary,
  },
  lessonMonth: {
    fontSize: Typography.fontSize.tiny,
    fontWeight: Typography.fontWeight.medium,
    color: Colors.primary,
  },
  lessonInfo: {
    flex: 1,
  },
  lessonInstrument: {
    fontSize: Typography.fontSize.body,
    fontWeight: Typography.fontWeight.semibold,
    color: Colors.textPrimary,
    marginBottom: Spacing.xs,
    textTransform: 'capitalize',
  },
  lessonTime: {
    fontSize: Typography.fontSize.caption,
    color: Colors.textSecondary,
    marginBottom: Spacing.xs,
  },
  lessonTeacher: {
    fontSize: Typography.fontSize.small,
    color: Colors.teacher,
    marginTop: Spacing.xs,
  },
  lessonStudent: {
    fontSize: Typography.fontSize.small,
    color: Colors.student,
    marginTop: Spacing.xs,
  },
  availableBadge: {
    alignSelf: 'flex-start',
    backgroundColor: Colors.success + '20',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: BorderRadius.sm,
    marginTop: Spacing.xs,
  },
  availableText: {
    fontSize: Typography.fontSize.tiny,
    fontWeight: Typography.fontWeight.medium,
    color: Colors.success,
  },

  // Empty State
  emptyCard: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.xl,
    padding: Spacing.xxl,
    alignItems: 'center',
    ...Shadows.medium,
  },
  emptyTitle: {
    fontSize: Typography.fontSize.h3,
    fontWeight: Typography.fontWeight.semibold,
    color: Colors.textPrimary,
    marginTop: Spacing.lg,
    marginBottom: Spacing.sm,
  },
  emptyText: {
    fontSize: Typography.fontSize.body,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginBottom: Spacing.lg,
  },
  emptyButton: {
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
  },
  emptyButtonText: {
    fontSize: Typography.fontSize.body,
    fontWeight: Typography.fontWeight.semibold,
    color: Colors.surface,
  },
});