import React, { useState } from 'react';
import { getApiKey, testAndSaveApiKey, clearSavedApiKey } from '../data/fdc';

const SIGNUP_URL = 'https://fdc.nal.usda.gov/api-key-signup.html';

export default function SettingsView() {
  const [keyInput, setKeyInput] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [hasSavedKey, setHasSavedKey] = useState(() => !!getApiKey());
  const [message, setMessage] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);

  const handleTestSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (testing) return;
    if (!keyInput.trim()) {
      setIsError(true);
      setMessage('Enter an API key first.');
      return;
    }
    setTesting(true);
    setMessage(null);
    try {
      const result = await testAndSaveApiKey(keyInput);
      if (result.ok) {
        setHasSavedKey(true);
        setKeyInput('');
        setIsError(false);
        setMessage('API key verified and saved. You can now search USDA FoodData Central from the Foods tab.');
      } else {
        setIsError(true);
        setMessage(result.message);
      }
    } catch {
      setIsError(true);
      setMessage('Could not reach USDA FoodData Central. Check your internet connection and try again.');
    } finally {
      setTesting(false);
    }
  };

  const handleRemove = () => {
    clearSavedApiKey();
    setHasSavedKey(false);
    setKeyInput('');
    setIsError(false);
    setMessage('Saved API key removed.');
  };

  return (
    <div>
      <h1>Settings</h1>
      <div className="card">
        <h2>USDA FoodData Central API key</h2>
        <p className="muted">
          A free USDA API key lets Nouri search and import verified food data from{' '}
          <a href="https://fdc.nal.usda.gov" target="_blank" rel="noreferrer">FoodData Central</a>.
          Get a key at{' '}
          <a href={SIGNUP_URL} target="_blank" rel="noreferrer">{SIGNUP_URL}</a>,
          paste it below, then choose <strong>Test &amp; Save</strong>. The key is only saved after USDA accepts it.
        </p>
        <p className="muted">
          Status: {hasSavedKey ? 'An API key is saved in this browser.' : 'No API key saved yet.'}
        </p>
        <form onSubmit={handleTestSave}>
          <div className="field">
            <label htmlFor="settings-api-key">API key</label>
            <div style={{ display: 'flex', gap: '8px' }}>
              <input
                id="settings-api-key"
                type={showKey ? 'text' : 'password'}
                autoComplete="off"
                placeholder={hasSavedKey ? 'Paste a new key to replace the saved one' : 'Paste your USDA API key'}
                value={keyInput}
                onChange={(e) => setKeyInput(e.target.value)}
              />
              <button
                type="button"
                className="button"
                style={{ flexShrink: 0 }}
                onClick={() => setShowKey((v) => !v)}
                aria-pressed={showKey}
              >
                {showKey ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>
          <button className="button primary" type="submit" disabled={testing}>
            {testing ? 'Testing…' : 'Test & Save'}
          </button>{' '}
          <button type="button" className="button" onClick={handleRemove} disabled={!hasSavedKey && !keyInput}>
            Remove saved key
          </button>
        </form>
        {message ? (
          <p style={{ color: isError ? 'var(--color-danger)' : 'var(--color-success)' }} role={isError ? 'alert' : 'status'}>
            {message}
          </p>
        ) : null}
        <p className="muted">
          Security note: the key is stored only in this browser (localStorage) and is sent only to USDA
          FoodData Central. Browser storage is not secure against someone with access to this browser
          profile or developer tools — use a personal device, and remove the key when sharing the device.
          The key is never included in Nouri exports.
        </p>
      </div>
    </div>
  );
}
