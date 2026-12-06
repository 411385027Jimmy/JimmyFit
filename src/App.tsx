import { useCallback, useEffect, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import { Layout, type NavTab } from './components/Layout';
import { EXERCISES } from './data/exercises';
import { saveBodyMetric, saveWorkoutPlan } from './db/indexedDb';
import { AnalyzerPage } from './features/analyzer/AnalyzerPage';
import { HistoryPage } from './features/history/HistoryPage';
import { OnboardingWizard } from './features/onboarding/OnboardingWizard';
import { PlannerPage } from './features/planner/PlannerPage';
import { generateWeeklyWorkoutPlan } from './features/planner/planGenerator';
import { getTodayIsoDate } from './features/planner/workoutGenerator';
import { ProfileBodyMetricsPage } from './features/profile/ProfileBodyMetricsPage';
import { CLOUD_SYNCED_EVENT, useCloudAuth } from './lib/cloudSync';
import { useThemeMode } from './lib/theme';
import type {
  MovementArchetype,
  UserProfile,
  WorkoutPlan,
} from './types/fitness';
import { computeDailyNutritionTargets } from './utils/physiology';
import { saveBodyweightKg } from './utils/trainingStats';
import {
  getSavedUserProfile,
  saveActivePlanId,
  saveUserProfile,
} from './utils/userProfile';

interface AnalyzerTarget {
  exerciseId: string;
  archetype?: MovementArchetype;
  requestKey: number;
}

function readInitialNavigation(): {
  tab: NavTab;
  target: AnalyzerTarget | null;
} {
  const path = window.location.pathname;
  const params = new URLSearchParams(window.location.search);
  const exerciseId = params.get('exerciseId');

  if (path.startsWith('/analyzer') || exerciseId) {
    if (exerciseId) {
      const matched = EXERCISES.find((ex) => ex.id === exerciseId);
      return {
        tab: 'analyzer',
        target: {
          exerciseId,
          archetype: matched?.archetype,
          requestKey: Date.now(),
        },
      };
    }
    return { tab: 'analyzer', target: null };
  }

  if (path.startsWith('/history')) {
    return { tab: 'history', target: null };
  }

  if (path.startsWith('/profile')) {
    return { tab: 'profile', target: null };
  }

  return { tab: 'planner', target: null };
}

export function App() {
  useThemeMode();
  const cloudAuth = useCloudAuth();
  const initialNav = readInitialNavigation();
  const [userProfile, setUserProfile] = useState<UserProfile | null>(() =>
    getSavedUserProfile(),
  );
  const [planRefreshKey, setPlanRefreshKey] = useState(0);
  const [activeTab, setActiveTab] = useState<NavTab>(initialNav.tab);
  const [analyzerTarget, setAnalyzerTarget] = useState<AnalyzerTarget | null>(
    initialNav.target,
  );

  useEffect(() => {
    const splash = document.getElementById('ironflow-launch-splash');
    if (!splash) return;

    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    const holdDelayMs = prefersReducedMotion ? 0 : 460;
    const fadeDurationMs = prefersReducedMotion ? 140 : 300;
    let removeTimer: number | undefined;

    const leaveTimer = window.setTimeout(() => {
      splash.classList.add('is-leaving');
      removeTimer = window.setTimeout(() => {
        splash.remove();
      }, fadeDurationMs);
    }, holdDelayMs);

    return () => {
      window.clearTimeout(leaveTimer);
      if (removeTimer !== undefined) {
        window.clearTimeout(removeTimer);
      }
    };
  }, []);

  const handleOnboardingComplete = useCallback(
    async (profile: UserProfile, preGeneratedPlan?: WorkoutPlan) => {
      const enrichedProfile: UserProfile = {
        ...profile,
        nutritionTargets:
          profile.nutritionTargets ?? computeDailyNutritionTargets(profile),
      };
      saveUserProfile(enrichedProfile);
      saveBodyweightKg(enrichedProfile.weightKg);

      const generatedPlan =
        preGeneratedPlan ??
        generateWeeklyWorkoutPlan(EXERCISES, {
          goal: enrichedProfile.goal,
          experienceLevel: enrichedProfile.experienceLevel,
          daysPerWeek: enrichedProfile.daysPerWeek,
          sessionDurationMin: enrichedProfile.sessionDurationMin,
          environment: enrichedProfile.environment,
          gender: enrichedProfile.gender,
          age: enrichedProfile.age,
          bodyFatPct: enrichedProfile.bodyFatPct,
        });
      saveActivePlanId(generatedPlan.id);

      const persistWithTimeout = Promise.allSettled([
        saveBodyMetric({
          date: getTodayIsoDate(),
          weightKg: enrichedProfile.weightKg,
          skeletalMuscleKg: enrichedProfile.skeletalMuscleKg,
          bodyFatPct: enrichedProfile.bodyFatPct,
          updatedAt: Date.now(),
        }),
        saveWorkoutPlan(generatedPlan),
      ]);

      const timeout = new Promise<void>((resolve) => {
        window.setTimeout(resolve, 1500);
      });

      await Promise.race([persistWithTimeout, timeout]);

      setUserProfile(enrichedProfile);
      setPlanRefreshKey((k) => k + 1);
      setActiveTab('planner');
    },
    [],
  );

  const handleUpdateUserProfile = useCallback((updatedProfile: UserProfile) => {
    const stamped: UserProfile = {
      ...updatedProfile,
      updatedAt: Date.now(),
    };
    saveUserProfile(stamped);
    saveBodyweightKg(stamped.weightKg);
    setUserProfile(stamped);
  }, []);

  const handleOnboardingSkip = useCallback(() => {
    const now = Date.now();
    const baseProfile: UserProfile = {
      goal: 'hypertrophy',
      experienceLevel: 'intermediate',
      daysPerWeek: 4,
      sessionDurationMin: 60,
      environment: 'full_gym',
      heightCm: 170,
      weightKg: 70,
      skipped: true,
      createdAt: now,
      updatedAt: now,
    };
    const skippedProfile: UserProfile = {
      ...baseProfile,
      nutritionTargets: computeDailyNutritionTargets(baseProfile),
    };
    saveUserProfile(skippedProfile);
    setUserProfile(skippedProfile);
  }, []);

  const handleAnalyzeExercise = useCallback(
    (exerciseId: string, archetype?: MovementArchetype) => {
      const matched = EXERCISES.find((ex) => ex.id === exerciseId);
      setAnalyzerTarget({
        exerciseId,
        archetype: archetype ?? matched?.archetype,
        requestKey: Date.now(),
      });
      setActiveTab('analyzer');
    },
    [],
  );

  useEffect(() => {
    const onNavigateAnalyzer = (event: Event) => {
      const detail = (
        event as CustomEvent<{
          exerciseId?: string;
          archetype?: MovementArchetype;
        }>
      ).detail;
      if (detail?.exerciseId) {
        handleAnalyzeExercise(detail.exerciseId, detail.archetype);
      }
    };

    window.addEventListener('ironflow:navigate-analyzer', onNavigateAnalyzer);
    return () => {
      window.removeEventListener(
        'ironflow:navigate-analyzer',
        onNavigateAnalyzer,
      );
    };
  }, [handleAnalyzeExercise]);

  useEffect(() => {
    const onCloudSynced = (event: Event) => {
      const syncedProfile = (
        event as CustomEvent<{ userProfile?: UserProfile | null }>
      ).detail?.userProfile;
      if (syncedProfile) {
        setUserProfile(syncedProfile);
      } else {
        const latest = getSavedUserProfile();
        if (latest) setUserProfile(latest);
      }
      setPlanRefreshKey((k) => k + 1);
    };

    window.addEventListener(CLOUD_SYNCED_EVENT, onCloudSynced);
    return () => {
      window.removeEventListener(CLOUD_SYNCED_EVENT, onCloudSynced);
    };
  }, []);

  const handleTabChange = (tab: NavTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    const nextPath =
      tab === 'planner'
        ? '/'
        : tab === 'analyzer'
          ? '/analyzer'
          : tab === 'history'
            ? '/history'
            : '/profile';
    if (window.location.pathname !== nextPath) {
      window.history.pushState({ tab }, '', nextPath);
    }
  };

  const handleRestartOnboarding = () => {
    try {
      localStorage.removeItem('userProfile');
    } catch {
      // Ignore storage errors
    }
    setUserProfile(null);
  };

  return (
    <MotionConfig reducedMotion="user">
      {!userProfile ? (
        <OnboardingWizard
          onComplete={handleOnboardingComplete}
          onSkip={handleOnboardingSkip}
          onGoogleSignIn={
            cloudAuth.isConfigured && !cloudAuth.user
              ? () => void cloudAuth.signInWithGoogle()
              : undefined
          }
        />
      ) : (
        <Layout activeTab={activeTab} onTabChange={handleTabChange}>
          {activeTab === 'planner' && (
            <PlannerPage
              userProfile={userProfile}
              planRefreshKey={planRefreshKey}
              onAnalyzeExercise={handleAnalyzeExercise}
              onRestartOnboarding={handleRestartOnboarding}
            />
          )}
          {activeTab === 'analyzer' && (
            <AnalyzerPage
              initialExerciseId={analyzerTarget?.exerciseId}
              initialArchetype={analyzerTarget?.archetype}
              selectionRequestKey={analyzerTarget?.requestKey}
              onViewHistory={() => handleTabChange('history')}
            />
          )}
          {activeTab === 'history' && (
            <HistoryPage
              onAnalyzeExercise={handleAnalyzeExercise}
              onNavigateTab={handleTabChange}
            />
          )}
          {activeTab === 'profile' && (
            <ProfileBodyMetricsPage
              userProfile={userProfile}
              onUpdateUserProfile={handleUpdateUserProfile}
              onRestartOnboarding={handleRestartOnboarding}
              cloudAuth={cloudAuth}
            />
          )}
        </Layout>
      )}
    </MotionConfig>
  );
}

export default App;
