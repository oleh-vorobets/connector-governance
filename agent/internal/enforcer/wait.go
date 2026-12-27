package enforcer

import (
	"context"
	"time"
)

const (
	minCheckInSeconds = 5
	maxCheckInSeconds = 3600
	firstRetry        = 5 * time.Second
	longestRetry      = 5 * time.Minute
	retryVariation    = 0.2
)

// CheckInWait brings what the server asks for into the agreed range.
func CheckInWait(seconds int) time.Duration {
	return time.Duration(min(max(seconds, minCheckInSeconds), maxCheckInSeconds)) * time.Second
}

// RetryWait doubles with each failure in a row. random, from 0 up to 1, spreads the computers out.
func RetryWait(failures int, random float64) time.Duration {
	base := firstRetry
	for i := 1; i < failures && base < longestRetry; i++ {
		base *= 2
	}
	base = min(base, longestRetry)
	return time.Duration(float64(base) * (1 - retryVariation + retryVariation*random))
}

func sleep(ctx context.Context, d time.Duration) error {
	timer := time.NewTimer(d)
	defer timer.Stop()
	select {
	case <-ctx.Done():
		return ctx.Err()
	case <-timer.C:
		return nil
	}
}
