import styles from './page-skeleton.module.css';

import type { PageShape } from '@/modules/presentation/navigation';

function Lines() {
  return (
    <div className={styles.lines}>
      <span />
      <span />
      <span />
    </div>
  );
}

function Rows({ portraits = false }: { portraits?: boolean }) {
  return (
    <div className={styles.rows}>
      {[0, 1, 2, 3].map((row) => (
        <div key={row}>
          {portraits && <span className={styles.avatar} />}
          <Lines />
        </div>
      ))}
    </div>
  );
}

function Gallery({
  catalog = false,
  actions = !catalog,
}: {
  catalog?: boolean;
  actions?: boolean;
}) {
  return (
    <div className={styles.gallery}>
      {(catalog ? [0, 1, 2, 3] : [0, 1, 2]).map((index) => (
        <div key={index}>
          <span className={styles.media} />
          <Lines />
          {actions && <span className={styles.action} />}
        </div>
      ))}
    </div>
  );
}

function Fields() {
  return (
    <div className={styles.fields}>
      <span />
      <span />
      <span />
    </div>
  );
}

function Composition({ variant }: { variant: PageShape }) {
  switch (variant) {
    case 'player':
      return (
        <div className={styles.player}>
          <div>
            <span className={styles.media} />
            <Lines />
          </div>
          <Rows />
        </div>
      );
    case 'video':
      return (
        <>
          <div className={styles.toolbar}>
            <span className={styles.title} />
            <span className={styles.action} />
          </div>
          <Gallery actions={false} />
        </>
      );
    case 'shop':
      return (
        <>
          <div className={styles.toolbar}>
            <span className={styles.title} />
            <span className={styles.action} />
            <span className={styles.action} />
          </div>
          <Gallery catalog />
        </>
      );
    case 'home':
      return (
        <>
          <div className={styles.masthead}>
            <span />
            <span />
          </div>
          <div className={styles.lead}>
            <span className={styles.kicker} />
            <span className={styles.title} />
            <span className={styles.subtitle} />
            <Lines />
            <span className={styles.action} />
          </div>
          <Rows />
        </>
      );
    case 'article':
      return (
        <>
          <div className={styles.lead}>
            <span className={styles.kicker} />
            <span className={styles.title} />
            <span className={styles.subtitle} />
          </div>
          <Lines />
          <Lines />
          <Lines />
        </>
      );
    case 'archive':
      return (
        <>
          <div className={styles.toolbar}>
            <span className={styles.title} />
            <span className={styles.action} />
          </div>
          <div className={styles.tabs}>
            <span />
            <span />
            <span />
            <span />
            <span />
            <span />
            <span />
          </div>
          <span className={styles.kicker} />
          <Rows />
        </>
      );
    case 'poll':
      return (
        <>
          <span className={styles.title} />
          <div className={styles.split}>
            <div>
              <span className={styles.kicker} />
              <span className={styles.title} />
              <span className={styles.subtitle} />
              <span className={styles.kicker} />
            </div>
            <Fields />
          </div>
        </>
      );
    case 'forum':
      return (
        <>
          <div className={styles.toolbar}>
            <span className={styles.title} />
            <div className={styles.masthead}>
              <span />
              <span />
            </div>
          </div>
          <div className={styles.directory}>
            <Fields />
            <div>
              <span className={styles.kicker} />
              <Rows portraits />
            </div>
          </div>
        </>
      );
    case 'product':
      return (
        <div className={styles.split}>
          <span className={styles.media} />
          <div>
            <span className={styles.title} />
            <Lines />
            <span className={styles.action} />
          </div>
        </div>
      );
    case 'questions':
      return (
        <div className={styles.questions}>
          <div>
            <span className={styles.title} />
            <Lines />
            <span className={styles.action} />
          </div>
          <div className={styles.ballot}>
            <span className={styles.kicker} />
            <span className={styles.title} />
            <Fields />
            <span className={styles.action} />
          </div>
          <Rows />
        </div>
      );
    case 'form':
      return (
        <>
          <span className={styles.title} />
          <Fields />
          <span className={styles.action} />
        </>
      );
    default:
      return (
        <>
          <span className={styles.title} />
          {variant === 'rows' ? <Rows portraits /> : <Gallery />}
        </>
      );
  }
}

export function PageSkeleton({ variant }: { variant: PageShape }) {
  return (
    <div aria-hidden="true" className={styles.page} data-skeleton={variant}>
      <Composition variant={variant} />
    </div>
  );
}

export function ListSkeleton({ label, variant }: { label: string; variant: 'rows' | 'gallery' }) {
  return (
    <div role="status" className={styles.inline}>
      <span className="sr-only">{label}</span>
      <div aria-hidden="true" className={styles.list} data-skeleton={variant}>
        {variant === 'rows' ? <Rows portraits /> : <Gallery />}
      </div>
    </div>
  );
}
