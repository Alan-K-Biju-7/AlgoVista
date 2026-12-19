import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import './SimulatorPage.css';
import { PHASE_GROUPS, SIMULATOR_SECTIONS, WORKSPACE_TABS } from './simulator/sections';
import { VISUALIZERS } from './simulator/visualizers';
import OverviewTab from './simulator/tabs/OverviewTab';
import ProblemTab from './simulator/tabs/ProblemTab';
import EditorAndVisualTab from './simulator/tabs/EditorAndVisualTab';

export default function SimulatorPage() {
  const { hash } = useLocation();
  const [activeId, setActiveId] = useState('array');
  const [activeTab, setActiveTab] = useState('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [editorLanguage, setEditorLanguage] = useState('javascript');
  const [editorNotice, setEditorNotice] = useState(null);
  const [splitRatio, setSplitRatio] = useState(34);
  const [isDraggingSplit, setIsDraggingSplit] = useState(false);
  const [sessionState, setSessionState] = useState({
    visitedProblem: false,
    openedEditor: false,
    viewedVisualizer: false,
    sourceAction: 'Started from overview',
  });

  const splitContainerRef = useRef(null);

  const activeSection = useMemo(
    () => SIMULATOR_SECTIONS.find((section) => section.id === activeId) || SIMULATOR_SECTIONS[0],
    [activeId]
  );

  const ActiveComponent = VISUALIZERS[activeSection.id];
  const editorCode =
    activeSection.editorTemplates?.[editorLanguage] ||
    '// Code template unavailable for this topic yet.';

  const clampSplit = (value) => Math.max(24, Math.min(52, value));

  useEffect(() => {
    const hashId = decodeURIComponent((hash || '').replace(/^#/, ''));
    if (!hashId || hashId === activeId) return;
    if (!SIMULATOR_SECTIONS.some((section) => section.id === hashId)) return;

    setActiveId(hashId);
    setActiveTab('overview');
    setSidebarOpen(false);
    setSplitRatio(34);
    setEditorNotice(null);
    setSessionState({
      visitedProblem: false,
      openedEditor: false,
      viewedVisualizer: false,
      sourceAction: 'Opened from deep link',
    });
  }, [activeId, hash]);

  const updateSplitFromClientX = (clientX) => {
    const el = splitContainerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const percent = ((clientX - rect.left) / rect.width) * 100;
    setSplitRatio(clampSplit(percent));
  };

  const startSplitDrag = () => {
    setIsDraggingSplit(true);
  };

  const stopSplitDrag = () => {
    setIsDraggingSplit(false);
  };

  const handleSplitKeyDown = (event) => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      setSplitRatio((prev) => clampSplit(prev - 2));
    }
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      setSplitRatio((prev) => clampSplit(prev + 2));
    }
    if (event.key === 'Home') {
      event.preventDefault();
      setSplitRatio(24);
    }
    if (event.key === 'End') {
      event.preventDefault();
      setSplitRatio(52);
    }
  };

  const openTab = (tab, reason) => {
    setActiveTab(tab);
    if (tab !== 'editor') setEditorNotice(null);
    setSessionState((prev) => ({
      ...prev,
      visitedProblem: prev.visitedProblem || tab === 'problem',
      openedEditor: prev.openedEditor || tab === 'editor',
      viewedVisualizer: prev.viewedVisualizer || tab === 'visualize',
      sourceAction: reason || prev.sourceAction,
    }));
  };

  const resetFlowForTopic = (id) => {
    setActiveId(id);
    setActiveTab('overview');
    setSidebarOpen(false);
    setEditorNotice(null);
    setSplitRatio(34);
    setSessionState({
      visitedProblem: false,
      openedEditor: false,
      viewedVisualizer: false,
      sourceAction: 'Started from overview',
    });
  };

  const renderTabContent = () => {
    if (activeTab === 'overview') return <OverviewTab activeSection={activeSection} openTab={openTab} />;
    if (activeTab === 'problem') return <ProblemTab activeSection={activeSection} openTab={openTab} />;
    return <EditorAndVisualTab activeSection={activeSection} openTab={openTab} sessionState={sessionState} editorLanguage={editorLanguage} setEditorLanguage={setEditorLanguage} editorNotice={editorNotice} setEditorNotice={setEditorNotice} editorCode={editorCode} splitRatio={splitRatio} isDraggingSplit={isDraggingSplit} splitContainerRef={splitContainerRef} startSplitDrag={startSplitDrag} stopSplitDrag={stopSplitDrag} handleSplitKeyDown={handleSplitKeyDown} updateSplitFromClientX={updateSplitFromClientX} ActiveComponent={ActiveComponent} activeTab={activeTab} />;
  };

  return (
    <div className="simulator-shell">
      <button
        type="button"
        className="simulator-mobile-toggle"
        onClick={() => setSidebarOpen((prev) => !prev)}
        aria-expanded={sidebarOpen}
        aria-label={sidebarOpen ? 'Close simulator navigation' : 'Open simulator navigation'}
      >
        <span className="simulator-mobile-toggle__line" />
        <span className="simulator-mobile-toggle__line" />
        <span className="simulator-mobile-toggle__line" />
        <span className="simulator-mobile-toggle__text">
          {sidebarOpen ? 'Close topics' : 'Browse topics'}
        </span>
      </button>

      <aside className={`simulator-sidebar ${sidebarOpen ? 'is-open' : ''}`}>
        <div className="simulator-sidebar__intro">
          <p className="simulator-sidebar__eyebrow">AlgoVista</p>
          <h2 className="simulator-sidebar__title">Simulator Workspace</h2>
          <p className="simulator-sidebar__copy">
            Pick one topic and focus on a single interactive module at a time.
          </p>
        </div>

        {PHASE_GROUPS.map((group) => {
          const items = SIMULATOR_SECTIONS.filter((section) => section.phase === group.phase);

          return (
            <div key={group.phase} className="simulator-sidebar__group">
              <div className="simulator-sidebar__group-head">
                <span
                  className="simulator-sidebar__group-dot"
                  style={{ background: group.color, boxShadow: `0 0 12px ${group.color}55` }}
                />
                <p className="simulator-sidebar__group-label" style={{ color: group.color }}>
                  {group.label}
                </p>
              </div>

              <div className="simulator-sidebar__items">
                {items.map((item) => {
                  const isActive = item.id === activeId;

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => resetFlowForTopic(item.id)}
                      className={`simulator-nav-item ${isActive ? 'is-active' : ''}`}
                      style={{
                        borderColor: isActive ? `${item.color}55` : 'transparent',
                        background: isActive ? `${item.color}14` : 'transparent',
                      }}
                    >
                      <div className="simulator-nav-item__row">
                        <div className="simulator-nav-item__left">
                          <span
                            className="simulator-nav-item__accent"
                            style={{ background: item.color }}
                          />
                          <span
                            className="simulator-nav-item__label"
                            style={{
                              fontWeight: isActive ? 800 : 600,
                              color: isActive ? 'var(--text-primary)' : 'var(--text-muted)',
                            }}
                          >
                            {item.label}
                          </span>
                        </div>

                        {isActive && (
                          <span
                            className="simulator-nav-item__active-dot"
                            style={{ background: item.color }}
                          />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </aside>

      <section className="simulator-main" aria-label="Interactive simulator workspace">
        <section className="simulator-hero">
          <div className="simulator-hero__chips">
            <span
              className="simulator-chip"
              style={{
                background: `${activeSection.color}14`,
                borderColor: `${activeSection.color}33`,
                color: activeSection.color,
              }}
            >
              {activeSection.phase}
            </span>

            <span
              className="simulator-hero__pulse"
              style={{
                background: activeSection.color,
                boxShadow: `0 0 12px ${activeSection.color}88`,
              }}
            />
            <span className="simulator-hero__meta">Interactive DSA workspace</span>
          </div>

          <div className="simulator-hero__content">
            <div className="simulator-hero__text">
              <h1 className="simulator-hero__title">{activeSection.label}</h1>
              <p className="simulator-hero__summary">{activeSection.summary}</p>
            </div>

            <div className="simulator-hero__stats">
              <div className="simulator-stat-card">
                <p className="simulator-stat-card__label">Mode</p>
                <p className="simulator-stat-card__value">
                  {activeTab === 'visualize'
                    ? 'Practice + Visualize'
                    : activeTab === 'problem'
                    ? 'Problem Solving'
                    : activeTab === 'editor'
                    ? 'Code Workspace'
                    : 'Learn'}
                </p>
              </div>
              <div className="simulator-stat-card">
                <p className="simulator-stat-card__label">Difficulty</p>
                <p className="simulator-stat-card__value">{activeSection.difficulty}</p>
              </div>
            </div>
          </div>
        </section>

        <section className="simulator-session-bar">
          <div className="simulator-session-bar__left">
            <p className="simulator-session-bar__eyebrow">Current practice session</p>
            <div className="simulator-session-bar__row">
              <span className="simulator-session-bar__pill" style={{ color: activeSection.color, borderColor: `${activeSection.color}44` }}>
                {activeSection.label}
              </span>
              <span className="simulator-session-bar__meta">{activeSection.problem.title}</span>
              <span className="simulator-session-bar__meta">Language: {editorLanguage}</span>
            </div>
          </div>

          <div className="simulator-session-bar__progress">
            <span className={`simulator-flow-dot ${sessionState.visitedProblem ? 'is-done' : ''}`}>Problem</span>
            <span className={`simulator-flow-dot ${sessionState.openedEditor ? 'is-done' : ''}`}>Editor</span>
            <span className={`simulator-flow-dot ${sessionState.viewedVisualizer ? 'is-done' : ''}`}>Visualize</span>
          </div>
        </section>

        <section className="simulator-stage">
          <div className="simulator-stage__toolbar">
            <div>
              <p className="simulator-stage__eyebrow">Active workspace</p>
              <h2 className="simulator-stage__title">{activeSection.label}</h2>
            </div>

            <div className="simulator-stage__tabs" role="tablist" aria-label="Simulator workspace tabs">
              {WORKSPACE_TABS.map((tab) => {
                const isActive = tab === activeTab;
                const label = tab.charAt(0).toUpperCase() + tab.slice(1);

                return (
                  <button
                    key={tab}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className={`simulator-tab ${isActive ? 'is-active' : ''}`}
                    onClick={() => openTab(tab, `Switched tab to ${label}`)}
                    style={{
                      borderColor: isActive ? `${activeSection.color}33` : 'var(--border-subtle)',
                      background: isActive ? `${activeSection.color}14` : 'var(--bg-panel)',
                      color: isActive ? activeSection.color : 'var(--text-muted)',
                    }}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="simulator-stage__body">{renderTabContent()}</div>
        </section>
      </section>
    </div>
  );
}
