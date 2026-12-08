package com.safetytrackpro.app;

import android.app.Activity;
import androidx.annotation.NonNull;
import androidx.core.content.ContextCompat;
import androidx.credentials.ClearCredentialStateRequest;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.ClearCredentialException;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;
import androidx.credentials.exceptions.NoCredentialException;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;
import com.google.android.libraries.identity.googleid.GoogleIdTokenParsingException;

@CapacitorPlugin(name = "NativeGoogleAuth")
public class NativeGoogleAuthPlugin extends Plugin {

    @PluginMethod
    public void signIn(PluginCall call) {
        String serverClientId = call.getString("serverClientId");
        if (serverClientId == null || serverClientId.trim().isEmpty()) {
            call.reject("Missing Google OAuth Web Client ID.", "MISSING_CLIENT_ID");
            return;
        }

        Activity activity = getActivity();
        if (activity == null) {
            call.reject("Activity unavailable.", "NO_ACTIVITY");
            return;
        }

        try {
            CredentialManager credentialManager = CredentialManager.create(activity);
            GetSignInWithGoogleOption googleOption = new GetSignInWithGoogleOption.Builder(serverClientId.trim())
                .build();

            GetCredentialRequest request = new GetCredentialRequest.Builder()
                .addCredentialOption(googleOption)
                .build();

            credentialManager.getCredentialAsync(
                activity,
                request,
                null,
                ContextCompat.getMainExecutor(activity),
                new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                    @Override
                    public void onResult(@NonNull GetCredentialResponse result) {
                        Credential credential = result.getCredential();
                        if (
                            credential instanceof CustomCredential &&
                            GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(credential.getType())
                        ) {
                            try {
                                GoogleIdTokenCredential googleCred = GoogleIdTokenCredential.createFrom(credential.getData());
                                JSObject ret = new JSObject();
                                ret.put("idToken", googleCred.getIdToken());
                                ret.put("email", googleCred.getId());
                                if (googleCred.getDisplayName() != null) {
                                    ret.put("displayName", googleCred.getDisplayName());
                                }
                                call.resolve(ret);
                            } catch (GoogleIdTokenParsingException parseEx) {
                                call.reject("Invalid Google ID token response: " + parseEx.getMessage(), "PARSE_ERROR");
                            }
                        } else {
                            call.reject("Unexpected credential type: " + credential.getType(), "UNEXPECTED_CREDENTIAL");
                        }
                    }

                    @Override
                    public void onError(@NonNull GetCredentialException e) {
                        if (e instanceof GetCredentialCancellationException) {
                            call.reject("Google sign-in was cancelled.", "USER_CANCELLED");
                        } else if (e instanceof NoCredentialException) {
                            call.reject(
                                "No Google account credential available. Ensure an Android app (com.safetytrackpro.app) with SHA-1 is added in Firebase Console and you are signed into a Google account on this device.",
                                "NO_CREDENTIAL"
                            );
                        } else {
                            String msg = e.getMessage() != null ? e.getMessage() : e.getClass().getSimpleName();
                            call.reject(msg, "CREDENTIAL_ERROR");
                        }
                    }
                }
            );
        } catch (Exception ex) {
            call.reject("Native Google Sign-In failed: " + ex.getMessage(), "INIT_ERROR");
        }
    }

    @PluginMethod
    public void signOut(PluginCall call) {
        Activity activity = getActivity();
        if (activity == null) {
            call.resolve();
            return;
        }
        try {
            CredentialManager credentialManager = CredentialManager.create(activity);
            credentialManager.clearCredentialStateAsync(
                new ClearCredentialStateRequest(),
                null,
                ContextCompat.getMainExecutor(activity),
                new CredentialManagerCallback<Void, ClearCredentialException>() {
                    @Override
                    public void onResult(Void result) {
                        call.resolve();
                    }

                    @Override
                    public void onError(@NonNull ClearCredentialException e) {
                        call.resolve();
                    }
                }
            );
        } catch (Exception ignored) {
            call.resolve();
        }
    }
}
