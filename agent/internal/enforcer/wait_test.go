package enforcer_test

import (
	"testing"
	"time"

	"connector-agent/internal/enforcer"
)

func TestCheckInWait(t *testing.T) {
	for _, tc := range []struct {
		seconds int
		want    time.Duration
	}{
		{60, 60 * time.Second},
		{5, 5 * time.Second},
		{3600, 3600 * time.Second},
		{4, 5 * time.Second},
		{0, 5 * time.Second},
		{-1, 5 * time.Second},
		{3601, 3600 * time.Second},
	} {
		if got := enforcer.CheckInWait(tc.seconds); got != tc.want {
			t.Errorf("CheckInWait(%d) = %v, want %v", tc.seconds, got, tc.want)
		}
	}
}

func TestRetryWait(t *testing.T) {
	const tolerance = time.Millisecond
	for _, tc := range []struct {
		failures       int
		lowest, almost time.Duration
	}{
		{1, 4 * time.Second, 5 * time.Second},
		{2, 8 * time.Second, 10 * time.Second},
		{3, 16 * time.Second, 20 * time.Second},
		{4, 32 * time.Second, 40 * time.Second},
		{5, 64 * time.Second, 80 * time.Second},
		{6, 128 * time.Second, 160 * time.Second},
		{7, 240 * time.Second, 300 * time.Second},
		{8, 240 * time.Second, 300 * time.Second},
		{1000, 240 * time.Second, 300 * time.Second},
	} {
		low := enforcer.RetryWait(tc.failures, 0)
		middle := enforcer.RetryWait(tc.failures, 0.5)
		high := enforcer.RetryWait(tc.failures, 0.999999)
		if (low - tc.lowest).Abs() > tolerance {
			t.Errorf("RetryWait(%d, 0) = %v, want %v", tc.failures, low, tc.lowest)
		}
		if (high-tc.almost).Abs() > tolerance || high > tc.almost {
			t.Errorf("RetryWait(%d, 0.999999) = %v, want just under %v", tc.failures, high, tc.almost)
		}
		if low >= middle || middle >= high {
			t.Errorf("RetryWait(%d, ...) = %v, %v, %v, want rising with random", tc.failures, low, middle, high)
		}
	}
}
