<script setup lang="ts">
useHead({ title: 'UMBRA — Terms of Service' })
useSeoMeta({
  description: 'UMBRA terms of service. Conditions for using our open-source self-hosted VPN manager.'
})
</script>

<template>
  <div>
    <LandingNav />
    <div
      class="wrap"
      style="padding-top:calc(var(--nav-h) + 48px);padding-bottom:96px;max-width:720px"
    >
      <h1 class="legal-title">
        Terms of Service
      </h1>
      <div class="legal-body">
        <p>Last updated: December 2026</p>
        <h2 class="legal-h2">
          1. Service
        </h2>
        <p>UMBRA is an open-source, self-hosted VPN management tool. The software is provided "as is" under the Apache 2.0 license.</p>
        <h2 class="legal-h2">
          2. Public beta
        </h2>
        <p>UMBRA is in public beta. It is used every day, but features may change and bugs may remain. You run it on your own infrastructure and remain responsible for it.</p>
        <h2 class="legal-h2">
          3. Disclaimer
        </h2>
        <p>The software is provided without warranty of any kind, as stated in the Apache 2.0 license. UMBRA operates no service on your behalf: there is no uptime to guarantee, since everything runs on your machines.</p>
        <h2 class="legal-h2">
          4. Contact
        </h2>
        <p>
          For any questions, contact us at
          <a
            href="mailto:contact@umbravpn.io"
            style="color:var(--accent)"
          >contact@umbravpn.io</a>.
        </p>
      </div>
    </div>
    <LandingFooter />
  </div>
</template>

<style scoped>
.legal-title { font-family:var(--font-disp); font-size:32px; font-weight:800; margin-bottom:32px; }
.legal-h2 { font-family:var(--font-disp); font-size:18px; font-weight:700; color:var(--text); }
.legal-body { font-family:var(--font-body); font-size:14px; color:var(--muted); line-height:2; display:flex; flex-direction:column; gap:24px; }
</style>
