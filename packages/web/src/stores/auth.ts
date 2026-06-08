// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: MIT-0

import {
  type AuthSession,
  type ConfirmSignUpInput,
  confirmSignIn,
  confirmSignUp,
  fetchAuthSession,
  signIn,
  signOut,
  signUp,
} from 'aws-amplify/auth';
import { defineStore, getActivePinia } from 'pinia';
import { getPath } from '@/utils/object';

type UseAuthStoreState = {
  session?: AuthSession;
  isAuthenticated: boolean;
  newPasswordRequired: boolean;
  token: string | null;
  preferredRole?: string;
  emailCodeChallengeRequired: boolean;
};

export const AuthStore = defineStore('auth', {
  state: (): UseAuthStoreState => ({
    session: undefined,
    isAuthenticated: false,
    newPasswordRequired: false,
    token: null,
    preferredRole: undefined,
    emailCodeChallengeRequired: false,
  }),
  getters: {
    userEmail: (state) =>
      getPath<string | undefined>(
        state.session?.tokens?.idToken?.payload,
        'email',
      ),
    identityId: (state) => state.session?.identityId,
    userName: (state) => {
      const payload = state.session?.tokens?.idToken?.payload;
      const identities = getPath<unknown[]>(payload, 'identities');
      if (Array.isArray(identities) && identities.length > 0) {
        return getPath<string>(identities[0], 'userId', 'N/A');
      }
      return getPath<string>(payload, 'cognito:username', 'N/A');
    },
    userSub: (state) => state.session?.userSub ?? null,
    userGroups(state): Array<string> {
      const cognitoGroups = getPath<unknown>(
        state.session?.tokens?.accessToken?.payload,
        'cognito:groups',
      );
      return Array.isArray(cognitoGroups) ? (cognitoGroups as string[]) : [];
    },
    userPoolId: () => import.meta.env.VITE_APP_USER_POOL_ID,
    isAdmin(): boolean {
      return this.userGroups.includes('administrator-group') ?? false;
    },
    isUser(): boolean {
      return this.userGroups.includes('user-group') ?? false;
    },
    oidcCustomProviderName: () => {
      return import.meta.env.VITE_APP_OIDC_NAME;
    },
  },
  actions: {
    async passwordLogin(userData: { username: string; password: string }) {
      const signInOutput = await signIn(userData);
      if (
        signInOutput.nextStep.signInStep ===
        'CONFIRM_SIGN_IN_WITH_NEW_PASSWORD_REQUIRED'
      ) {
        this.newPasswordRequired = true;
        this.isAuthenticated = false;
        return;
      }
      const session = await fetchAuthSession();
      this.isAuthenticated = !!session.credentials;
      return;
    },
    async emailLogin(email: string) {
      try {
        const { nextStep: signInNextStep } = await signIn({
          username: email,
          options: {
            authFlowType: 'USER_AUTH',
            preferredChallenge: 'EMAIL_OTP',
          },
        });
        if (signInNextStep.signInStep === 'CONFIRM_SIGN_IN_WITH_EMAIL_CODE') {
          this.emailCodeChallengeRequired = true;
          this.isAuthenticated = false;
          return;
        }
      } catch (e) {
        if (e instanceof Error) throw e;
      }
    },
    async confirmSignInEmailCode(challengeResponse: string) {
      try {
        const { nextStep: confirmSignInNextStep } = await confirmSignIn({
          challengeResponse,
        });

        if (confirmSignInNextStep.signInStep === 'DONE') {
          this.isAuthenticated = true;
          this.emailCodeChallengeRequired = false;
        }
      } catch (e) {
        if (e instanceof Error) throw e;
      }
    },
    async login(userData: { username: string; password: string }) {
      const signInOutput = await signIn(userData);
      if (
        signInOutput.nextStep.signInStep ===
        'CONFIRM_SIGN_IN_WITH_NEW_PASSWORD_REQUIRED'
      ) {
        this.newPasswordRequired = true;
        this.isAuthenticated = false;
        return;
      }

      if (signInOutput.isSignedIn) {
        const session: AuthSession = await fetchAuthSession();
        // eslint-disable-next-line @typescript-eslint/ban-ts-comment
        // @ts-expect-error deep type instantiation on Pinia `this.session` assignment
        this.session = session;
        this.isAuthenticated = !!session.credentials;
        this.preferredRole =
          getPath<{ toString(): string } | undefined>(
            session.tokens?.idToken?.payload,
            'cognito:preferred_role',
          )?.toString() || undefined;
        return;
      }
    },
    async currentSession() {
      try {
        const session = await fetchAuthSession();

        if (!session.credentials && !session.tokens) {
          throw new Error('Unauthorized');
        }
        this.session = session;
        return { credentials: session.credentials };
      } catch (e) {
        console.error(e);
        await this.router.push({ name: 'logout' });
      }
    },
    async getCredentials() {
      try {
        const session = await this.currentSession();
        if (session?.credentials) return session.credentials;
      } catch (e) {
        console.error(e);
        await this.router.push({ name: 'logout' });
      }
    },
    async logOut() {
      await signOut();
      this.session = undefined;
      this.isAuthenticated = false;
    },
    async loadUser(forceRefresh?: boolean) {
      try {
        const session = await fetchAuthSession({
          forceRefresh: forceRefresh || false,
        });
        this.session = session;
        if (this.session?.credentials) {
          this.isAuthenticated = !!this.session.credentials;
        }
      } catch (e) {
        console.error(e);
      }
    },
    async register(userData: {
      username: string;
      email: string;
      password: string;
    }) {
      try {
        const payload = {
          username: userData.username,
          password: userData.password,
          attributes: {
            email: userData.email,
          },
        };
        const user = await signUp(payload);
        return user;
      } catch (error) {
        console.error(error);
      }
    },
    async confirmRegistration(userData: ConfirmSignUpInput) {
      return await confirmSignUp(userData);
    },
    async setPassword(password: string) {
      const response = await confirmSignIn({ challengeResponse: password });
      await this.loadUser();
      return response;
    },
    async reset() {
      const activePinia = getActivePinia();
      if (activePinia) {
        for (const state of Object.entries(activePinia.state.value)) {
          const storeDefinition = defineStore(state[0], state[1]);
          const store = storeDefinition(activePinia);
          store.$reset();
        }
      }
      await this.router.push({ name: 'login' });
    },
  },
});
