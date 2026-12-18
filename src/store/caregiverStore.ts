import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { PERSIST_VERSION } from '@/constants/defaults';
import type {
  CaredForPatient,
  CaregiverContact,
  CaregiverPatientDashboard,
  UUID,
} from '@/types';

import { STORAGE_KEYS, createDosewellStorage } from './storage';

interface CaregiverPersisted {
  /** Patient side: people who care for me, keyed by link id. */
  contacts: Record<UUID, CaregiverContact>;
  /** Caregiver side: people I care for, keyed by patient id. */
  caredFor: Record<UUID, CaredForPatient>;
  /** Cached read-only dashboards, keyed by patient id. */
  dashboards: Record<UUID, CaregiverPatientDashboard>;
}

export interface CaregiverState extends CaregiverPersisted {
  hydrated: boolean;
  setContacts: (list: readonly CaregiverContact[]) => void;
  removeContact: (linkId: UUID) => void;
  setCaredFor: (list: readonly CaredForPatient[]) => void;
  removeCaredFor: (patientId: UUID) => void;
  setDashboard: (dashboard: CaregiverPatientDashboard) => void;
  removeDashboard: (patientId: UUID) => void;
  reset: () => void;
}

export const useCaregiverStore = create<CaregiverState>()(
  persist(
    (set) => ({
      contacts: {},
      caredFor: {},
      dashboards: {},
      hydrated: false,

      setContacts: (list) => {
        const next: Record<UUID, CaregiverContact> = {};
        for (const contact of list) next[contact.linkId] = contact;
        set({ contacts: next });
      },

      removeContact: (linkId) => {
        set((state) => {
          if (!(linkId in state.contacts)) return state;
          const next = { ...state.contacts };
          delete next[linkId];
          return { contacts: next };
        });
      },

      setCaredFor: (list) => {
        const next: Record<UUID, CaredForPatient> = {};
        for (const patient of list) next[patient.patientId] = patient;
        set({ caredFor: next });
      },

      removeCaredFor: (patientId) => {
        set((state) => {
          const nextCaredFor = { ...state.caredFor };
          const nextDashboards = { ...state.dashboards };
          delete nextCaredFor[patientId];
          delete nextDashboards[patientId];
          return { caredFor: nextCaredFor, dashboards: nextDashboards };
        });
      },

      setDashboard: (dashboard) => {
        set((state) => ({
          dashboards: { ...state.dashboards, [dashboard.patientId]: dashboard },
        }));
      },

      removeDashboard: (patientId) => {
        set((state) => {
          if (!(patientId in state.dashboards)) return state;
          const next = { ...state.dashboards };
          delete next[patientId];
          return { dashboards: next };
        });
      },

      reset: () => {
        set({ contacts: {}, caredFor: {}, dashboards: {} });
      },
    }),
    {
      name: STORAGE_KEYS.caregivers,
      version: PERSIST_VERSION,
      storage: createDosewellStorage<CaregiverPersisted>(),
      partialize: (state): CaregiverPersisted => ({
        contacts: state.contacts,
        caredFor: state.caredFor,
        dashboards: state.dashboards,
      }),
      onRehydrateStorage: () => (_state, error) => {
        if (error) console.warn('[caregivers] could not restore cached data');
        useCaregiverStore.setState({ hydrated: true });
      },
    },
  ),
);
