import styles from '@/components/catalog/catalog.module.css';
export default function LoadingShop() {
  return <div className={styles.skeletonPage} role="status" aria-label="Loading the mango collection"><div/><div/><div/><div/></div>;
}
