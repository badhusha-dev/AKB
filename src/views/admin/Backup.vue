<script setup>
import { useOrders } from '../../stores/orders.js'
import { useCatalog } from '../../stores/catalog.js'
import { download, ordersCSV } from '../../utils/export.js'
const store = useCatalog(),
  orders = useOrders()
</script>
<template>
  <section>
    <h2>Backup &amp; export</h2>
    <p>Order files contain private customer details. Keep them in a secure location.</p>
    <div class="box actions">
      <button class="btn" @click="download('products.json', store.data.products)">Products JSON</button>
      <button class="btn" @click="download('combos.json', store.data.combos)">Combos JSON</button>
      <button class="btn" @click="download('restaurant.json', store.data)">Restaurant data JSON</button>
      <button
        class="btn"
        :disabled="orders.loading || !!orders.error"
        @click="download('orders.csv', ordersCSV(orders.entries), true)"
      >
        All orders CSV
      </button>
      <button
        class="btn"
        :disabled="orders.loading || !!orders.error"
        @click="download('orders.json', orders.entries)"
      >
        Order snapshots JSON
      </button>
    </div>
    <p>These files include image URLs. Back up Storage files and Auth separately in Supabase.</p>
  </section>
</template>
